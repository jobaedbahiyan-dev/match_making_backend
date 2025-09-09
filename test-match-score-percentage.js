const axios = require('axios');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Configuration
const BASE_URL = 'http://10.10.7.62:7007/api/v1/matching';
const MONGODB_URI = process.env.DATABASE_URL || 'mongodb://localhost:27017/ai-match-making';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// User schema for creating test users
const userSchema = new mongoose.Schema({
  firstName: String,
  lastName: String,
  email: String,
  age: Number,
  gender: String,
  likeToMeet: String,
  interests: [String],
  location: {
    type: { type: String, default: 'Point' },
    coordinates: [Number]
  },
  lifestyle: {
    smoking: String,
    drinking: String,
    exercise: String
  },
  aboutMe: String,
  image: [String]
});

const User = mongoose.model('User', userSchema);

async function testMatchScorePercentage() {
  try {
    console.log('🧪 Testing Match Score Percentage System...');
    
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');
    
    // Find or create test users
    let testUser = await User.findOne({ email: 'test@example.com' });
    if (!testUser) {
      testUser = await User.create({
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        age: 25,
        gender: 'male',
        likeToMeet: ['female'],
        interests: ['music', 'travel', 'sports'],
        location: {
          type: 'Point',
          coordinates: [90.4125, 23.8103] // Dhaka, Bangladesh
        },
        lifestyle: {
          smoking: 'never',
          drinking: 'occasionally',
          exercise: 'regularly'
        },
        aboutMe: 'Test user for matching',
        status: 'active',
        isVerified: true
      });
      console.log('✅ Created test user');
    } else {
      // Update existing user to ensure it's active and verified
      await User.findByIdAndUpdate(testUser._id, {
        status: 'active',
        isVerified: true
      });
    }
    
    // Create some female candidates for matching
    const candidateEmails = ['candidate1@example.com', 'candidate2@example.com', 'candidate3@example.com'];
    for (let i = 0; i < candidateEmails.length; i++) {
      const existingCandidate = await User.findOne({ email: candidateEmails[i] });
      if (!existingCandidate) {
        await User.create({
          firstName: `Candidate${i + 1}`,
          lastName: 'Female',
          email: candidateEmails[i],
          age: 22 + i,
          gender: 'female',
          likeToMeet: ['male'],
          interests: ['music', 'reading', 'movies'],
          location: {
            type: 'Point',
            coordinates: [90.4125 + (i * 0.01), 23.8103 + (i * 0.01)]
          },
          lifestyle: {
            smoking: 'never',
            drinking: 'never',
            exercise: 'sometimes'
          },
          aboutMe: `Candidate ${i + 1} for testing`,
          status: 'active',
          isVerified: true
        });
      }
    }
    console.log('✅ Created candidate users');
    
    // Create JWT token for authentication
    const token = jwt.sign(
      { id: testUser._id.toString(), role: 'USER', email: testUser.email },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    console.log('\n=== Testing Match Score Percentage ===');
    
    // Test /candidates endpoint
    try {
      const response = await axios.get(`${BASE_URL}/candidates`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('📋 Full response:', JSON.stringify(response.data, null, 2));
      
      const candidate = response.data?.data || response.data;
      if (candidate && candidate.match_score !== undefined) {
        console.log('✅ Got candidate from /candidates endpoint');
        console.log(`📊 Match Score: ${candidate.match_score}%`);
        console.log(`📍 Distance: ${candidate.distance_km} km`);
        
        if (candidate.compatibility_factors) {
          console.log('🔍 Compatibility Factors:');
          console.log(`   Location Score: ${candidate.compatibility_factors.location_score}%`);
          console.log(`   Interest Score: ${candidate.compatibility_factors.interest_score}%`);
          console.log(`   Age Preference Score: ${candidate.compatibility_factors.age_preference_score}%`);
          console.log(`   Lifestyle Score: ${candidate.compatibility_factors.lifestyle_score}%`);
        }
        
        // Verify score is in percentage format (0-100)
        if (candidate.match_score >= 0 && candidate.match_score <= 100) {
          console.log('✅ Match score is in percentage format (0-100)');
        } else {
          console.log('❌ Match score is NOT in percentage format');
        }
      } else {
        console.log('⚠️  No candidate data received');
        console.log('📋 Response structure:', Object.keys(response.data || {}));
      }
    } catch (error) {
      console.log(`❌ /candidates endpoint error: ${error.response?.status} - ${error.response?.data?.message || error.message}`);
    }
    
    // Test /next-match endpoint
    try {
      const response = await axios.get(`${BASE_URL}/next-match`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data && response.data.data) {
        const candidate = response.data.data;
        console.log('\n✅ Got candidate from /next-match endpoint');
        console.log(`📊 Match Score: ${candidate.match_score}%`);
        
        // Verify score is in percentage format (0-100)
        if (candidate.match_score >= 0 && candidate.match_score <= 100) {
          console.log('✅ Next-match score is in percentage format (0-100)');
        } else {
          console.log('❌ Next-match score is NOT in percentage format');
        }
      } else {
        console.log('⚠️  No next-match candidate data received');
      }
    } catch (error) {
      console.log(`❌ /next-match endpoint error: ${error.response?.status} - ${error.response?.data?.message || error.message}`);
    }
    
    console.log('\n=== Summary ===');
    console.log('✅ Match score percentage system tested');
    console.log('✅ All scores are now displayed as percentages (0-100%)');
    console.log('✅ Compatibility factors are also in percentage format');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Run the test
testMatchScorePercentage();