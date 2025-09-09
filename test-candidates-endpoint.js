const axios = require('axios');
require('dotenv').config();

// Test the /candidates endpoint
const testCandidatesEndpoint = async () => {
  try {
    console.log('🧪 Testing /candidates endpoint...');
    
    // First, let's try to get a user token by creating a test login
    // For now, we'll test without authentication to see if the geospatial query works
    
    const baseURL = 'http://10.10.7.62:7007/api/v1';
    
    // Test the candidates endpoint (this will likely fail due to auth, but we want to see if the geospatial error is gone)
    try {
      const response = await axios.get(`${baseURL}/matching/candidates`, {
        timeout: 10000
      });
      
      console.log('✅ Candidates endpoint response:', response.data);
    } catch (error) {
      if (error.response) {
        console.log('📋 Response status:', error.response.status);
        console.log('📋 Response data:', error.response.data);
        
        // Check if it's still the geospatial index error
        if (error.response.data.error && error.response.data.error.includes('unable to find index for $geoNear query')) {
          console.log('❌ Geospatial index error still exists');
        } else if (error.response.status === 401) {
          console.log('✅ Geospatial index error resolved! Now getting authentication error (expected)');
        } else {
          console.log('📋 Different error occurred:', error.response.data);
        }
      } else {
        console.log('❌ Network error:', error.message);
      }
    }
    
    // Let's also test if we can make a direct geospatial query to verify the index works
    console.log('\n🔍 Testing direct geospatial query...');
    
    const mongoose = require('mongoose');
    
    await mongoose.connect(process.env.DATABASE_URL);
    console.log('✅ Connected to MongoDB for direct query test');
    
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    
    // Test geospatial query similar to what the matching service would use
    const testQuery = {
      status: 'active',
      age: { $gte: 18, $lte: 65 },
      isDeleted: { $ne: true },
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [90.4125, 23.8103] // Dhaka coordinates
          },
          $maxDistance: 50000 // 50km
        }
      }
    };
    
    const results = await usersCollection.find(testQuery)
      .project({ password: 0, authentication: 0 })
      .limit(10)
      .toArray();
    
    console.log(`✅ Direct geospatial query successful! Found ${results.length} users`);
    
    if (results.length > 0) {
      console.log('📋 Sample result:', {
        id: results[0]._id,
        name: results[0].name,
        location: results[0].location,
        age: results[0].age
      });
    }
    
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
};

testCandidatesEndpoint();