import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  Button,
  Chip,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Alert,
  Divider,
  LinearProgress
} from '@mui/material';
import {
  TrendingUp,
  Schedule,
  Create,
  Analytics,
  LinkedIn,
  MoreVert,
  Add,
  Visibility,
  ThumbUp,
  Comment,
  Share,
  Person,
  Business,
  AccessTime
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi, contentApi, linkedinApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const Dashboard = () => {
  const { user } = useAuth();
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedContent, setSelectedContent] = useState(null);

  // Fetch dashboard data
  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => analyticsApi.getOverview(),
    refetchInterval: 5 * 60 * 1000 // Refetch every 5 minutes
  });

  const { data: recentContent, isLoading: contentLoading } = useQuery({
    queryKey: ['content', 'recent'],
    queryFn: () => contentApi.getContent({ limit: 5, sort: '-createdAt' })
  });

  const { data: linkedinProfile } = useQuery({
    queryKey: ['linkedin', 'profile'],
    queryFn: () => linkedinApi.getProfile(),
    enabled: !!user?.linkedinConnected
  });

  const { data: scheduledContent } = useQuery({
    queryKey: ['content', 'scheduled'],
    queryFn: () => contentApi.getScheduledContent({ limit: 3 })
  });

  const handleMenuClick = (event, content) => {
    setAnchorEl(event.currentTarget);
    setSelectedContent(content);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedContent(null);
  };

  const StatCard = ({ title, value, icon, trend, color = 'primary' }) => (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography color="text.secondary" variant="body2">
              {title}
            </Typography>
            <Typography variant="h4" sx={{ mt: 1 }}>
              {value}
            </Typography>
            {trend && (
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <TrendingUp 
                  sx={{ 
                    fontSize: 16, 
                    mr: 0.5, 
                    color: trend > 0 ? 'success.main' : 'error.main' 
                  }} 
                />
                <Typography 
                  variant="body2" 
                  color={trend > 0 ? 'success.main' : 'error.main'}
                >
                  {trend > 0 ? '+' : ''}{trend}%
                </Typography>
              </Box>
            )}
          </Box>
          <Avatar sx={{ bgcolor: `${color}.main` }}>
            {icon}
          </Avatar>
        </Box>
      </CardContent>
    </Card>
  );

  const ContentCard = ({ content }) => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body1" sx={{ mb: 1 }}>
              {content.text.length > 150 
                ? `${content.text.substring(0, 150)}...` 
                : content.text
              }
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Chip
                size="small"
                label={content.status}
                color={
                  content.status === 'published' ? 'success' :
                  content.status === 'scheduled' ? 'warning' : 'default'
                }
              />
              <Typography variant="caption" color="text.secondary">
                <AccessTime sx={{ fontSize: 12, mr: 0.5 }} />
                {new Date(content.createdAt).toLocaleDateString()}
              </Typography>
            </Box>
            {content.status === 'published' && content.analytics && (
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Visibility sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                  <Typography variant="caption">{content.analytics.impressions}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <ThumbUp sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                  <Typography variant="caption">{content.analytics.likes}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Comment sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                  <Typography variant="caption">{content.analytics.comments}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Share sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                  <Typography variant="caption">{content.analytics.shares}</Typography>
                </Box>
              </Box>
            )}
          </Box>
          <IconButton
            size="small"
            onClick={(e) => handleMenuClick(e, content)}
          >
            <MoreVert />
          </IconButton>
        </Box>
      </CardContent>
    </Card>
  );

  if (analyticsLoading || contentLoading) {
    return (
      <Box sx={{ width: '100%', mt: 2 }}>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Welcome back, {user?.firstName}!
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Here's your LinkedIn content performance overview
        </Typography>
      </Box>

      {/* LinkedIn Connection Status */}
      {!user?.linkedinConnected && (
        <Alert 
          severity="info" 
          action={
            <Button color="inherit" size="small">
              Connect LinkedIn
            </Button>
          }
          sx={{ mb: 3 }}
        >
          Connect your LinkedIn account to start publishing and get analytics
        </Alert>
      )}

      {/* Stats Overview */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Posts"
            value={analytics?.totalPosts || 0}
            icon={<Create />}
            trend={analytics?.postsGrowth}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Impressions"
            value={analytics?.totalImpressions?.toLocaleString() || '0'}
            icon={<Visibility />}
            trend={analytics?.impressionsGrowth}
            color="info"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Engagement Rate"
            value={`${analytics?.engagementRate || 0}%`}
            icon={<TrendingUp />}
            trend={analytics?.engagementGrowth}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Scheduled Posts"
            value={scheduledContent?.length || 0}
            icon={<Schedule />}
            color="warning"
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Recent Content */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6">Recent Content</Typography>
              <Button
                variant="contained"
                startIcon={<Add />}
                href="/content/create"
              >
                Create Post
              </Button>
            </Box>
            
            {recentContent?.data?.length > 0 ? (
              recentContent.data.map((content) => (
                <ContentCard key={content._id} content={content} />
              ))
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Typography variant="body2" color="text.secondary">
                  No content yet. Create your first post to get started!
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            
            {/* LinkedIn Profile */}
            {linkedinProfile && (
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  LinkedIn Profile
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Avatar
                    src={linkedinProfile.profilePicture}
                    sx={{ mr: 2 }}
                  >
                    <Person />
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle1">
                      {linkedinProfile.firstName} {linkedinProfile.lastName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {linkedinProfile.headline}
                    </Typography>
                  </Box>
                </Box>
                <Divider sx={{ my: 2 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Connections
                  </Typography>
                  <Typography variant="body2">
                    {linkedinProfile.numConnections}
                  </Typography>
                </Box>
              </Paper>
            )}

            {/* Quick Actions */}
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Quick Actions
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<Create />}
                  href="/content/create"
                >
                  Create Post
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<Schedule />}
                  href="/scheduler"
                >
                  Schedule Content
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<Analytics />}
                  href="/analytics"
                >
                  View Analytics
                </Button>
                {!user?.linkedinConnected && (
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<LinkedIn />}
                    color="primary"
                  >
                    Connect LinkedIn
                  </Button>
                )}
              </Box>
            </Paper>

            {/* Upcoming Scheduled Posts */}
            {scheduledContent && scheduledContent.length > 0 && (
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Upcoming Posts
                </Typography>
                {scheduledContent.map((content) => (
                  <Box key={content._id} sx={{ mb: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                      {content.text.substring(0, 80)}...
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(content.scheduledFor).toLocaleString()}
                    </Typography>
                  </Box>
                ))}
              </Paper>
            )}
          </Box>
        </Grid>
      </Grid>

      {/* Content Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleMenuClose}>View Details</MenuItem>
        <MenuItem onClick={handleMenuClose}>Edit</MenuItem>
        <MenuItem onClick={handleMenuClose}>Duplicate</MenuItem>
        <MenuItem onClick={handleMenuClose} sx={{ color: 'error.main' }}>
          Delete
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default Dashboard;
