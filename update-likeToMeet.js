const mongoose = require('mongoose');
require('dotenv').config();

async function updateLikeToMeetFields() {
  try {
    await mongoose.connect(process.env.DATABASE_URL || 'mongodb://localhost:27017/ai-match-making');
    console.log('Connected to MongoDB');
    
    const User = mongoose.model('User', new mongoose.Schema({}, {strict: false}));
    
    // Update string likeToMeet fields to arrays
    const result = await User.updateMany(
      { likeToMeet: { $type: 'string' } },
      [{ $set: { likeToMeet: ['$likeToMeet'] } }]
    );
    
    console.log('Updated likeToMeet fields:', result.modifiedCount, 'documents');
    
    // Also ensure test user and candidates have proper status and verification
    await User.updateMany(
      { firstName: { $in: ['Test', 'Candidate1', 'Candidate2', 'Candidate3'] } },
      { $set: { status: 'active', isVerified: true } }
    );
    
    console.log('Updated user status and verification');
    
    // Show updated users
    const users = await User.find({}, 'firstName gender likeToMeet status isVerified');
    console.log('Updated users:', JSON.stringify(users, null, 2));
    
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

updateLikeToMeetFields();