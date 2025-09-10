const axios = require('axios');

const API_BASE_URL = 'http://10.10.7.62:7007/api/v1';

// Helper function to make HTTP requests
function makeRequest(method, url, data = null, headers = {}) {
  return axios({
    method,
    url,
    data,
    headers,
    timeout: 10000
  });
}

// Test the next-match same value issue
async function testNextMatchSameValueIssue() {
  console.log('🔍 Testing Next-Match Same Value Issue');
  console.log('====================================\n');
  
  try {
    // Test 1: Check server status
    console.log('Test 1: Checking server status...');
    try {
      const healthResponse = await makeRequest('GET', 'http://10.10.7.62:7007');
      console.log('✅ Server is running on port 7007\n');
    } catch (error) {
      console.log('❌ Server is not responding. Please run: npm run dev\n');
      return;
    }
    
    console.log('=== Testing Next-Match Consistency Issue ===\n');
    
    // Test multiple calls to next-match endpoint to see if it returns same value
    console.log('Testing multiple calls to /next-match endpoint...');
    
    const results = [];
    
    for (let i = 1; i <= 5; i++) {
      try {
        console.log(`Call ${i}: Making request to /next-match...`);
        const response = await makeRequest('GET', `${API_BASE_URL}/matching/next-match`);
        
        if (response.data && response.data.data) {
          const candidate = response.data.data;
          results.push({
            call: i,
            candidateId: candidate._id,
            candidateName: `${candidate.firstName} ${candidate.lastName}`,
            matchScore: candidate.match_score,
            distance: candidate.distance_km
          });
          
          console.log(`   ✅ Got candidate: ${candidate.firstName} ${candidate.lastName} (ID: ${candidate._id})`);
          console.log(`   📊 Match Score: ${candidate.match_score}%, Distance: ${candidate.distance_km}km`);
        } else {
          results.push({
            call: i,
            candidateId: null,
            candidateName: 'No candidate found',
            matchScore: null,
            distance: null
          });
          console.log(`   ⚠️  No candidate found`);
        }
        
        // Wait 1 second between calls
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.log(`   ❌ Call ${i} failed: ${error.response?.status} - ${error.response?.data?.message || error.message}`);
        results.push({
          call: i,
          candidateId: 'ERROR',
          candidateName: 'Request failed',
          matchScore: null,
          distance: null,
          error: error.response?.status || error.message
        });
      }
    }
    
    console.log('\n=== Analysis of Results ===');
    
    // Check if all results are the same
    const uniqueCandidates = [...new Set(results.map(r => r.candidateId).filter(id => id && id !== 'ERROR'))];
    
    console.log(`\n📊 Summary:`);
    console.log(`   Total calls made: ${results.length}`);
    console.log(`   Successful calls: ${results.filter(r => r.candidateId && r.candidateId !== 'ERROR').length}`);
    console.log(`   Failed calls: ${results.filter(r => r.candidateId === 'ERROR').length}`);
    console.log(`   No candidate calls: ${results.filter(r => r.candidateId === null).length}`);
    console.log(`   Unique candidates returned: ${uniqueCandidates.length}`);
    
    if (uniqueCandidates.length === 1 && results.filter(r => r.candidateId && r.candidateId !== 'ERROR').length > 1) {
      console.log('\n🚨 ISSUE CONFIRMED: Same candidate returned multiple times!');
      console.log(`   Same candidate ID: ${uniqueCandidates[0]}`);
      console.log(`   This indicates the next-match endpoint is not properly cycling through candidates.`);
    } else if (uniqueCandidates.length > 1) {
      console.log('\n✅ GOOD: Different candidates returned in multiple calls');
      console.log('   The next-match endpoint is working correctly.');
    } else if (uniqueCandidates.length === 0) {
      console.log('\n⚠️  NO CANDIDATES: No candidates were returned in any call');
      console.log('   This could mean all available users have been interacted with.');
    }
    
    console.log('\n📋 Detailed Results:');
    results.forEach(result => {
      if (result.error) {
        console.log(`   Call ${result.call}: ERROR - ${result.error}`);
      } else if (result.candidateId === null) {
        console.log(`   Call ${result.call}: No candidate found`);
      } else {
        console.log(`   Call ${result.call}: ${result.candidateName} (${result.candidateId}) - Score: ${result.matchScore}%`);
      }
    });
    
    console.log('\n=== Possible Solutions ===');
    if (uniqueCandidates.length === 1 && results.filter(r => r.candidateId && r.candidateId !== 'ERROR').length > 1) {
      console.log('1. Check if getNextMatchExcludingPassed method is properly excluding interacted users');
      console.log('2. Verify that user interactions are being recorded correctly');
      console.log('3. Consider implementing a session-based exclusion mechanism');
      console.log('4. Add randomization to candidate selection when multiple candidates have same score');
    }
    
    console.log('\n=== Current Implementation Analysis ===');
    console.log('- /next-match uses getNextMatchExcludingPassed method');
    console.log('- This method excludes users from getInteractedUserIds (both passed and discovered)');
    console.log('- If all available users have been interacted with, same result will be returned');
    console.log('- The method should ideally track which users were already shown in current session');
    
    console.log('\n🎯 Test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testNextMatchSameValueIssue();