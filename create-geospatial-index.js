const mongoose = require('mongoose');
require('dotenv').config();

// MongoDB connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE_URL, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const createGeospatialIndex = async () => {
  try {
    await connectDB();
    
    const db = mongoose.connection.db;
    const usersCollection = db.collection('users');
    
    // Check existing indexes
    console.log('📋 Checking existing indexes...');
    const existingIndexes = await usersCollection.indexes();
    console.log('Current indexes:', existingIndexes.map(idx => idx.name));
    
    // Check if location index already exists
    const locationIndexExists = existingIndexes.some(idx => 
      idx.key && idx.key.location
    );
    
    if (locationIndexExists) {
      console.log('✅ Location index already exists');
    } else {
      console.log('🔧 Creating 2dsphere index on location field...');
      
      // Create 2dsphere index for geospatial queries
      const result = await usersCollection.createIndex(
        { location: '2dsphere' },
        { 
          name: 'location_2dsphere',
          background: true 
        }
      );
      
      console.log('✅ Successfully created geospatial index:', result);
    }
    
    // Verify the index was created
    const updatedIndexes = await usersCollection.indexes();
    console.log('\n📋 Updated indexes:');
    updatedIndexes.forEach(idx => {
      console.log(`- ${idx.name}: ${JSON.stringify(idx.key)}`);
    });
    
    // Check users with location data
    const usersWithLocation = await usersCollection.countDocuments({
      'location.coordinates': { $exists: true, $ne: null }
    });
    
    const totalUsers = await usersCollection.countDocuments();
    
    console.log(`\n📊 Location data statistics:`);
    console.log(`- Total users: ${totalUsers}`);
    console.log(`- Users with location coordinates: ${usersWithLocation}`);
    console.log(`- Users without location: ${totalUsers - usersWithLocation}`);
    
    // Test a sample geospatial query
    console.log('\n🧪 Testing geospatial query...');
    const sampleQuery = await usersCollection.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [90.4125, 23.8103] // Dhaka coordinates
          },
          $maxDistance: 50000 // 50km
        }
      }
    }).limit(5).toArray();
    
    console.log(`✅ Geospatial query test successful! Found ${sampleQuery.length} users near Dhaka`);
    
  } catch (error) {
    console.error('❌ Error creating geospatial index:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed');
  }
};

createGeospatialIndex();