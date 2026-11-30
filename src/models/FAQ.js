import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true, index: true },
  answer: { type: String, required: true, trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  keywords: [{ type: String, trim: true }],
  tags: [{ type: String, trim: true }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isPublished: { type: Boolean, default: true, index: true },
  viewCount: { type: Number, default: 0 }
}, { timestamps: true });

faqSchema.index({ question: 'text', answer: 'text', keywords: 'text', tags: 'text' });

export default mongoose.model('FAQ', faqSchema);
