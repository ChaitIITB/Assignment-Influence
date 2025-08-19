const mongoose = require('mongoose');

const contentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  contentType: {
    type: String,
    enum: ['article', 'post', 'video', 'image', 'poll'],
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'scheduled', 'published', 'failed'],
    default: 'draft'
  },
  generationMethod: {
    type: String,
    enum: ['manual', 'ai-generated', 'ai-assisted'],
    default: 'manual'
  },
  aiModel: {
    type: String,
    enum: ['gpt-4', 'gpt-3.5-turbo', 'claude-3']
  },
  prompt: {
    type: String // Store the AI prompt used for generation
  },
  hashtags: [String],
  mentions: [String],
  media: [{
    type: {
      type: String,
      enum: ['image', 'video', 'document']
    },
    url: String,
    filename: String,
    size: Number
  }],
  targetAudience: {
    industries: [String],
    jobTitles: [String],
    companySizes: [String],
    locations: [String]
  },
  scheduling: {
    scheduledDate: Date,
    timezone: String,
    isRecurring: {
      type: Boolean,
      default: false
    },
    recurringPattern: {
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly']
      },
      interval: Number, // Every X days/weeks/months
      daysOfWeek: [Number], // 0-6 for Sunday-Saturday
      endDate: Date
    }
  },
  linkedinPost: {
    postId: String,
    postUrl: String,
    publishedAt: Date,
    visibility: {
      type: String,
      enum: ['public', 'connections-only', 'logged-in-users'],
      default: 'public'
    }
  },
  analytics: {
    impressions: {
      type: Number,
      default: 0
    },
    clicks: {
      type: Number,
      default: 0
    },
    likes: {
      type: Number,
      default: 0
    },
    comments: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    },
    engagementRate: {
      type: Number,
      default: 0
    },
    reach: {
      type: Number,
      default: 0
    },
    lastUpdated: Date
  },
  seoOptimization: {
    keywords: [String],
    metaDescription: String,
    readabilityScore: Number
  },
  contentScore: {
    qualityScore: Number, // AI-generated quality score 0-100
    engagementPrediction: Number, // Predicted engagement rate
    viralPotential: Number, // Predicted viral score 0-100
    sentimentScore: Number // Sentiment analysis score
  },
  versions: [{
    content: String,
    createdAt: Date,
    changes: String
  }],
  collaborators: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['editor', 'reviewer', 'viewer']
    },
    addedAt: Date
  }],
  comments: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    comment: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Pre-save middleware to update the updatedAt field
contentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Calculate engagement rate
contentSchema.methods.calculateEngagementRate = function() {
  if (this.analytics.impressions === 0) return 0;
  
  const totalEngagements = this.analytics.likes + 
                          this.analytics.comments + 
                          this.analytics.shares + 
                          this.analytics.clicks;
  
  this.analytics.engagementRate = (totalEngagements / this.analytics.impressions) * 100;
  return this.analytics.engagementRate;
};

// Index for performance
contentSchema.index({ userId: 1, createdAt: -1 });
contentSchema.index({ status: 1 });
contentSchema.index({ 'scheduling.scheduledDate': 1 });
contentSchema.index({ contentType: 1 });
contentSchema.index({ 'linkedinPost.postId': 1 });

module.exports = mongoose.model('Content', contentSchema);
