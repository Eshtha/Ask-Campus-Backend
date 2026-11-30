import express from 'express';
import Category from '../models/Category.js';
import FAQ from '../models/FAQ.js';
import { auth, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    res.json({ success: true, data: categories });
  } catch (error) { next(error); }
});

router.post('/', auth, authorize('admin'), async (req, res, next) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json({ success: true, data: category });
  } catch (error) { next(error); }
});

router.put('/:id', auth, authorize('admin'), async (req, res, next) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, data: category });
  } catch (error) { next(error); }
});

router.delete('/:id', auth, authorize('admin'), async (req, res, next) => {
  try {
    if (await FAQ.exists({ category: req.params.id })) {
      return res.status(409).json({ success: false, message: 'Category is in use by one or more FAQs' });
    }
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) { next(error); }
});

export default router;
