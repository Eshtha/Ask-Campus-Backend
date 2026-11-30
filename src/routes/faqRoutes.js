import express from 'express';
import FAQ from '../models/FAQ.js';
import { auth, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { search, category, page = 1, limit = 20, includeUnpublished } = req.query;
    const filter = { ...(includeUnpublished !== 'true' ? { isPublished: true } : {}) };
    if (category) filter.category = category;
    if (search) filter.$text = { $search: search };
    const skip = (Number(page) - 1) * Number(limit);
    let query = FAQ.find(filter).populate('category', 'name').sort(search ? { score: { $meta: 'textScore' } } : { createdAt: -1 });
    if (search) query = query.select({ score: { $meta: 'textScore' } });
    const [items, total] = await Promise.all([
      query.skip(skip).limit(Number(limit)),
      FAQ.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) } });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const faq = await FAQ.findById(req.params.id).populate('category', 'name');
    if (!faq) return res.status(404).json({ success: false, message: 'FAQ not found' });
    faq.viewCount += 1;
    await faq.save();
    res.json({ success: true, data: faq });
  } catch (error) { next(error); }
});

router.post('/', auth, authorize('admin'), async (req, res, next) => {
  try {
    const faq = await FAQ.create({ ...req.body, createdBy: req.user.id, updatedBy: req.user.id });
    res.status(201).json({ success: true, data: faq });
  } catch (error) { next(error); }
});

router.put('/:id', auth, authorize('admin'), async (req, res, next) => {
  try {
    const faq = await FAQ.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user.id }, { new: true, runValidators: true });
    if (!faq) return res.status(404).json({ success: false, message: 'FAQ not found' });
    res.json({ success: true, data: faq });
  } catch (error) { next(error); }
});

router.delete('/:id', auth, authorize('admin'), async (req, res, next) => {
  try {
    const faq = await FAQ.findByIdAndDelete(req.params.id);
    if (!faq) return res.status(404).json({ success: false, message: 'FAQ not found' });
    res.json({ success: true, message: 'FAQ deleted' });
  } catch (error) { next(error); }
});

export default router;
