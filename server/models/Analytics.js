const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  contentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Content',
    required: true
  },
  linkedinPostId: {
    type: String,
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  metrics: {
    impressions: {
      type: Number,
      default: 0
    },
    uniqueImpressions: {
      type: Number,
      default: 0
    },
    clicks: {
      type: Number,
      default: 0
    },
    clickThroughRate: {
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
    followers: {
      type: Number,
      default: 0
    },
    engagement: {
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
    videoViews: {
      type: Number,
      default: 0
    },
    videoViewsPercentage: {
      type: Number,
      default: 0
    }
  },
  demographics: {
    byLocation: [{
      location: String,
      count: Number,
      percentage: Number
    }],
    byIndustry: [{
      industry: String,
      count: Number,
      percentage: Number
    }],
    byJobFunction: [{
      jobFunction: String,
      count: Number,
      percentage: Number
    }],
    bySeniority: [{
      seniority: String,
      count: Number,
      percentage: Number
    }],
    byCompanySize: [{
      companySize: String,
      count: Number,
      percentage: Number
    }]
  },
  timeMetrics: {
    hourlyBreakdown: [{
      hour: Number, // 0-23
      impressions: Number,
      engagements: Number
    }],
    dayOfWeekBreakdown: [{
      day: Number, // 0-6 (Sunday-Saturday)
      impressions: Number,
      engagements: Number
    }]
  },
  competitorAnalysis: [{
    competitorName: String,
    competitorMetrics: {
      avgImpressions: Number,
      avgEngagementRate: Number,
      postFrequency: Number
    }
  }],
  sentimentAnalysis: {
    positive: {
      type: Number,
      default: 0
    },
    negative: {
      type: Number,
      default: 0
    },
    neutral: {
      type: Number,
      default: 0
    },
    overallScore: {
      type: Number,
      default: 0
    }
  },
  keywordPerformance: [{
    keyword: String,
    mentions: Number,
    sentiment: Number,
    engagement: Number
  }],
  conversionMetrics: {
    profileViews: {
      type: Number,
      default: 0
    },
    connectionRequests: {
      type: Number,
      default: 0
    },
    websiteClicks: {
      type: Number,
      default: 0
    },
    leadGeneration: {
      type: Number,
      default: 0
    }
  },
  isProcessed: {
    type: Boolean,
    default: false
  },
  dataSource: {
    type: String,
    enum: ['linkedin-api', 'manual', 'third-party'],
    default: 'linkedin-api'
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
analyticsSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Calculate engagement rate
analyticsSchema.methods.calculateEngagementRate = function() {
  if (this.metrics.impressions === 0) return 0;
  
  const totalEngagements = this.metrics.likes + 
                          this.metrics.comments + 
                          this.metrics.shares;
  
  this.metrics.engagementRate = (totalEngagements / this.metrics.impressions) * 100;
  return this.metrics.engagementRate;
};

// Calculate click-through rate
analyticsSchema.methods.calculateClickThroughRate = function() {
  if (this.metrics.impressions === 0) return 0;
  
  this.metrics.clickThroughRate = (this.metrics.clicks / this.metrics.impressions) * 100;
  return this.metrics.clickThroughRate;
};

// Index for performance
analyticsSchema.index({ userId: 1, date: -1 });
analyticsSchema.index({ contentId: 1 });
analyticsSchema.index({ linkedinPostId: 1 });
analyticsSchema.index({ date: -1 });
analyticsSchema.index({ isProcessed: 1 });

module.exports = mongoose.model('Analytics', analyticsSchema);
