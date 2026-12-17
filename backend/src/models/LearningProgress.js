const mongoose = require('mongoose');

const quizScoreSchema = new mongoose.Schema(
  {
    quizId: { type: String, required: true, trim: true },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1 },
    completedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const learningProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      unique: true,
    },
    completedLessons: {
      type: [String],
      default: [],
    },
    quizScores: {
      type: [quizScoreSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('LearningProgress', learningProgressSchema);
