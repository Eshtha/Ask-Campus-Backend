import express from 'express';
import User from '../models/User.js';
import FAQ from '../models/FAQ.js';
import Category from '../models/Category.js';
import ChatMessage from '../models/ChatMessage.js';
import { auth, authorize } from '../middleware/auth.js';

const router = express.Router();
router.use(auth, authorize('admin'));

router.get('/dashboard', async (req, res, next) => {
  try {
    const [students, faqs, conversations, questions, unanswered, categories] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      FAQ.countDocuments({ isPublished: true }),
      ChatMessage.distinct('conversationId'),
      ChatMessage.countDocuments({ role: 'user' }),
      ChatMessage.countDocuments({ role: 'assistant', status: 'unanswered' }),
      FAQ.aggregate([
        { $match: { isPublished: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
        { $unwind: '$category' },
        { $project: { name: '$category.name', count: 1, _id: 0 } },
        { $sort: { count: -1 } }
      ])
    ]);
    const recent = await ChatMessage.find({ role: 'user' })
      .populate('userId', 'name email').sort({ createdAt: -1 }).limit(8);
    res.json({
      success: true,
      data: {
        totals: { students, faqs, conversations: conversations.length, questions, unanswered },
        categoryDistribution: categories,
        recentActivity: recent
      }
    });
  } catch (error) { next(error); }
});

router.get('/students', async (req, res, next) => {
  try {
    const { search, active, page = 1, limit = 20 } = req.query;
    const filter = { role: 'student' };
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
    if (active !== undefined) filter.isActive = active === 'true';
    const skip = (Number(page) - 1) * Number(limit);
    const [students, total] = await Promise.all([
      User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items: students, total, page: Number(page), pages: Math.ceil(total / Number(limit)) } });
  } catch (error) { next(error); }
});

router.patch('/students/:id/status', async (req, res, next) => {
  try {
    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'student' },
      { isActive: Boolean(req.body.isActive) },
      { new: true, runValidators: true }
    ).select('-password');
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    res.json({ success: true, data: student });
  } catch (error) { next(error); }
});

router.get('/conversations', async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 20 } = req.query;
    const filter = { role: 'user' };
    if (search) filter.message = { $regex: search, $options: 'i' };
    if (status) filter.status = status;
    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      ChatMessage.find(filter).populate('userId', 'name email').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      ChatMessage.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) } });
  } catch (error) { next(error); }
});

router.get('/reports/most-asked', async (req, res, next) => {
  try {
    const data = await ChatMessage.aggregate([
      { $match: { role: 'user' } },
      { $group: { _id: { $toLower: '$message' }, question: { $first: '$message' }, occurrences: { $sum: 1 } } },
      { $sort: { occurrences: -1 } },
      { $limit: 50 }
    ]);
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/reports/unanswered', async (req, res, next) => {
  try {
    const data = await ChatMessage.aggregate([
      { $match: { role: 'assistant', status: { $in: ['unanswered', 'ai_error'] } } },
      { $lookup: { from: 'chatmessages', let: { userId: '$userId', conversationId: '$conversationId', createdAt: '$createdAt' }, pipeline: [
        { $match: { $expr: { $and: [
          { $eq: ['$userId', '$$userId'] },
          { $eq: ['$conversationId', '$$conversationId'] },
          { $eq: ['$role', 'user'] },
          { $lte: ['$createdAt', '$$createdAt'] }
        ] }}},
        { $sort: { createdAt: -1 } },
        { $limit: 1 }
      ], as: 'question' }},
      { $unwind: { path: '$question', preserveNullAndEmptyArrays: true } },
      { $project: { question: '$question.message', status: 1, createdAt: 1, userId: 1 } },
      { $sort: { createdAt: -1 } },
      { $limit: 100 }
    ]);
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/reports/activity', async (req, res, next) => {
  try {
    const days = await ChatMessage.aggregate([
      { $match: { role: 'user' } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, questions: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 30 }
    ]);
    res.json({ success: true, data: { daily: days } });
  } catch (error) { next(error); }
});

router.get('/reports/export', async (req, res, next) => {
  try {
    const type = req.query.type === 'unanswered' ? 'unanswered' : 'most-asked';
    let csv;
    if (type === 'unanswered') {
      const rows = await ChatMessage.find({ role: 'assistant', status: { $in: ['unanswered', 'ai_error'] } })
        .select('status createdAt userId').sort({ createdAt: -1 }).limit(1000);
      csv = 'status,createdAt,userId\n' + rows.map(row =>
        [row.status, row.createdAt.toISOString(), row.userId].map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')
      ).join('\n');
    } else {
      const rows = await ChatMessage.aggregate([
        { $match: { role: 'user' } },
        { $group: { _id: { $toLower: '$message' }, question: { $first: '$message' }, occurrences: { $sum: 1 } } },
        { $sort: { occurrences: -1 } }
      ]);
      csv = 'question,occurrences\n' + rows.map(row =>
        [row.question, row.occurrences].map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')
      ).join('\n');
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.csv"`);
    res.send(csv);
  } catch (error) { next(error); }
});

export default router;
