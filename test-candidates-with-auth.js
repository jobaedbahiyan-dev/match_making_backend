const axios = require('axios');
const mongoose = require('mongoose');
require('dotenv').config();

// Test the /candidates endpoint with proper authentication
const testCandidatesWithAuth = async () => {
  try {
    console.log('🧪 Testing /candidates endpoint with authentication...');
    
    // Connect to MongoDB to get a user for testing
    await mongoose.connect(process.env.DATABASE_URL);
    console.log('✅ Connected to MongoDB');
    
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    
    // Find a user to test with
    const testUser = await usersCollection.findOne({
      role: 'USER',
      isDeleted: { $ne: true },
      status: 'active'
    });
    
    if (!testUser) {
      console.log('❌ No active user found for testing');
      return;
    }
    
    console.log('📋 Found test user:', {
      id: testUser._id,
      name: testUser.name,
      email: testUser.email
    });
    
    // Create a JWT token for testing (we'll use the JWT helper)
    const jwt = require('jsonwebtoken');
    const payload = {
      id: testUser._id.toString(),
      role: testUser.role,
      email: testUser.email
    };
    
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
    
    console.log('🔑 Generated test token');
    
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    
    // Now test the candidates endpoint with authentication
    const baseURL = 'http://10.10.7.62:7007/api/v1';
    
    try {
      console.log('\n🎯 Testing /candidates endpoint with auth token...');
      
      const response = await axios.get(`${baseURL}/matching/candidates`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        timeout: 15000
      });
      
      console.log('✅ Candidates endpoint successful!');
      console.log('📋 Response status:', response.status);
      console.log('📋 Response data:', {
        success: response.data.success,
        message: response.data.message,
        candidatesCount: response.data.data ? response.data.data.length : 0,
        meta: response.data.meta
      });
      
      if (response.data.data && response.data.data.length > 0) {
        console.log('📋 Sample candidate:', {
          id: response.data.data[0]._id,
          name: response.data.data[0].name,
          age: response.data.data[0].age,
          location: response.data.data[0].location ? 'Has location' : 'No location'
        });
      }
      
    } catch (error) {
      if (error.response) {
        console.log('❌ API Error:');
        console.log('📋 Status:', error.response.status);
        console.log('📋 Data:', error.response.data);
        
        // Check if it's the geospatial error again
        if (error.response.data.error && error.response.data.error.includes('unable to find index for $geoNear query')) {
          console.log('❌ Geospatial index error still exists!');
        } else {
          console.log('📋 Different error - geospatial index is working');
        }
      } else {
        console.log('❌ Network error:', error.message);
      }
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
  }
};

testCandidatesWithAuth();