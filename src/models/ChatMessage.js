import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  conversationId: { type: String, required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  message: { type: String, required: true, trim: true },
  matchedFAQs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'FAQ', default: [] }],
  status: { type: String, enum: ['answered', 'unanswered', 'ai_error'], default: 'answered' },
  createdAt: { type: Date, default: Date.now, index: true }
});

chatMessageSchema.index({ userId: 1, conversationId: 1, createdAt: 1 });

export default mongoose.model('ChatMessage', chatMessageSchema);
