import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import FAQ from '../models/FAQ.js';
import ChatMessage from '../models/ChatMessage.js';
import { auth, authorize } from '../middleware/auth.js';
import { generateAnswer } from '../services/aiService.js';

const router = express.Router();
router.use(auth, authorize('student'));

router.post('/ask', async (req, res, next) => {
  try {
    const question = req.body.question?.trim();
    if (!question || question.length < 3) {
      return res.status(400).json({ success: false, message: 'Please enter a valid question' });
    }
    const conversationId = req.body.conversationId || crypto.randomUUID();

    let matches = [];
    try {
      matches = await FAQ.find(
        { isPublished: true, $text: { $search: question } },
        { score: { $meta: 'textScore' } }
      ).populate('category', 'name').sort({ score: { $meta: 'textScore' } }).limit(4);
    } catch (error) {
      // A text-index miss or not-yet-created index should remain a safe unanswered case.
      matches = [];
    }

    const stopWords = new Set(['what', 'when', 'where', 'which', 'how', 'does', 'can', 'is', 'are', 'the', 'for', 'from', 'with', 'need', 'i', 'do', 'to', 'of', 'a', 'an']);
    const questionTerms = question.toLowerCase().match(/[a-z0-9]+/g)?.filter((term) => term.length > 2 && !stopWords.has(term)) || [];
    const relevant = matches.filter((faq) => {
      const score = faq._doc?.score || faq.score || 0;
      const searchable = [
        faq.question,
        faq.answer,
        ...(faq.keywords || []),
        ...(faq.tags || [])
      ].join(' ').toLowerCase();
      const hasLexicalOverlap = questionTerms.some((term) => searchable.includes(term));
      return score > 0.35 && hasLexicalOverlap;
    }).slice(0, 3);

    await ChatMessage.create({
      userId: req.user.id,
      conversationId,
      role: 'user',
      message: question,
      matchedFAQs: relevant.map((faq) => faq._id),
      status: relevant.length ? 'answered' : 'unanswered'
    });

    let answer;
    let status = 'answered';
    if (!relevant.length) {
      answer = 'I could not find a verified FAQ answer for that question. Please contact the appropriate college department for confirmed information.';
      status = 'unanswered';
    } else {
      try {
        answer = await generateAnswer(question, relevant);
      } catch (error) {
        status = 'ai_error';
        answer = 'The AI service is temporarily unavailable. I found relevant information, but could not generate a verified response. Please try again shortly.';
        console.error(error.message);
      }
    }

    await ChatMessage.create({
      userId: req.user.id,
      conversationId,
      role: 'assistant',
      message: answer,
      matchedFAQs: relevant.map((faq) => faq._id),
      status
    });

    res.json({
      success: true,
      data: {
        conversationId,
        answer,
        status,
        sources: relevant.map((faq) => ({
          id: faq._id,
          question: faq.question,
          answer: faq.answer,
          category: faq.category?.name || 'General'
        }))
      }
    });
  } catch (error) { next(error); }
});

router.get('/conversations', async (req, res, next) => {
  try {
    const conversations = await ChatMessage.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(req.user.id) } },
      { $sort: { createdAt: -1 } },
      { $group: {
        _id: '$conversationId',
        title: { $first: '$message' },
        lastMessageAt: { $first: '$createdAt' },
        count: { $sum: 1 }
      }},
      { $sort: { lastMessageAt: -1 } }
    ]);
    res.json({ success: true, data: conversations });
  } catch (error) { next(error); }
});

router.get('/conversations/:conversationId', async (req, res, next) => {
  try {
    const messages = await ChatMessage.find({
      userId: req.user.id,
      conversationId: req.params.conversationId
    }).populate('matchedFAQs', 'question answer category').sort({ createdAt: 1 });
    res.json({ success: true, data: messages });
  } catch (error) { next(error); }
});

router.delete('/conversations/:conversationId', async (req, res, next) => {
  try {
    await ChatMessage.deleteMany({ userId: req.user.id, conversationId: req.params.conversationId });
    res.json({ success: true, message: 'Conversation deleted' });
  } catch (error) { next(error); }
});

export default router;
