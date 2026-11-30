const API_BASE = 'http://localhost:5000/api';

async function request(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const config = {
    method: options.method || 'GET',
    headers
  };
  if (options.body) {
    config.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, config);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return { status: res.status, data };
}

async function runE2ETests() {
  console.log('================================================================');
  console.log('  STARTING INDUSTRY-GRADE PREFERRED MASTER WORKFLOW TESTS');
  console.log('================================================================\n');

  try {
    // SETUP: Logins
    console.log('--- SETUP: Authenticating Users ---');
    const weaverLogin = await request(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: { email: 'muthuswamy.weaver@gmail.com', password: 'Weaver@123' }
    });
    const weaverToken = weaverLogin.data.data.token;
    const weaverUser = weaverLogin.data.data.user;
    console.log(`✓ Weaver Logged In: ${weaverUser.name} (${weaverUser._id})`);

    const workerALogin = await request(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: { email: 'kandasamy.jacquard@gmail.com', password: 'Worker@123' }
    });
    const workerAToken = workerALogin.data.data.token;
    const workerAUser = workerALogin.data.data.user;
    console.log(`✓ Master A (Kandasamy) Logged In: ${workerAUser.name} (${workerAUser._id})`);

    // Let's create or find Master B (Suresh Master) in Salem for alternative assignment test
    let workerBToken;
    let workerBUser;
    try {
      const workerBLogin = await request(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: { email: 'suresh.master@gmail.com', password: 'Worker@123' }
      });
      workerBToken = workerBLogin.data.data.token;
      workerBUser = workerBLogin.data.data.user;
      console.log(`✓ Master B (Suresh) Logged In: ${workerBUser.name} (${workerBUser._id})`);
    } catch (e) {
      const regB = await request(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: {
          name: 'Suresh Master (சுரேஷ் ஆசாரி)',
          email: 'suresh.master@gmail.com',
          phone: '9887766554',
          password: 'Worker@123',
          confirmPassword: 'Worker@123',
          role: 'JACQUARD_WORKER',
          experienceYears: 18,
          specialization: ['Border', 'Turning', 'Box Fitting'],
          location: {
            address: '45, Loom Street',
            city: 'Salem',
            district: 'Salem',
            pincode: '636001',
            state: 'Tamil Nadu',
            lat: 11.66,
            lng: 78.14
          }
        }
      });
      workerBToken = regB.data.data.token;
      workerBUser = regB.data.data.user;
      console.log(`✓ Master B Registered & Logged In: ${workerBUser.name} (${workerBUser._id})`);
    }

    // Fetch active service
    const servicesRes = await request(`${API_BASE}/services`);
    const service = servicesRes.data.data.services ? servicesRes.data.data.services[0] : servicesRes.data.data[0];
    console.log(`✓ Active Service: ${service.name.en} (${service._id})`);

    // TEST CASE 0: Fetch Eligible Masters for Salem
    console.log('\n--- TEST: Eligible Masters Endpoint ---');
    const eligibleRes = await request(`${API_BASE}/work-requests/eligible-masters?district=Salem`, {
      headers: { Authorization: `Bearer ${weaverToken}` }
    });
    console.log(`✓ Found ${eligibleRes.data.data.masters.length} eligible masters for Salem:`);
    eligibleRes.data.data.masters.forEach((m) => {
      console.log(`  - ${m.name} | ${m.location?.district} | ${m.experienceYears} yrs exp`);
    });
    if (eligibleRes.data.data.masters.length < 2) {
      throw new Error('Expected at least 2 eligible masters in Salem');
    }

    // TEST CASE 7: Invalid Master Attempt (Negative test)
    console.log('\n--- TEST CASE 7: Invalid Master Rejection ---');
    try {
      await request(`${API_BASE}/work-requests`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${weaverToken}` },
        body: {
          items: [{ serviceId: service._id, optionKey: service.options[0].optionKey, inputValue: 10 }],
          preferredMasterId: '654321098765432109876543', // non-existent
          preferredDate1: '2026-10-15',
          preferredDate2: '2026-10-18',
          location: {
            address: '10 Handloom Street',
            city: 'Salem',
            district: 'Salem',
            pincode: '636001',
            lat: 11.66,
            lng: 78.14
          }
        }
      });
      throw new Error('Test Case 7 Failed: Expected 400 error for invalid preferred master');
    } catch (err) {
      if (err.status === 400) {
        console.log(`✓ Correctly rejected invalid preferred master with 400: "${err.data?.message || err.message}"`);
      } else {
        throw err;
      }
    }

    // TEST CASE 1: User Prefers Master A (Kandasamy)
    console.log('\n--- TEST CASE 1: Work Request with Preferred Master A ---');
    const createReqRes = await request(`${API_BASE}/work-requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${weaverToken}` },
      body: {
        items: [{ serviceId: service._id, optionKey: service.options[0].optionKey, inputValue: 12 }],
        quantity: 1,
        preferredMasterId: workerAUser._id,
        preferredDate1: '2026-10-20',
        preferredDate2: '2026-10-22',
        description: 'Need skilled master for special border tuning',
        location: {
          address: '22 Weavers Colony',
          city: 'Salem',
          district: 'Salem',
          pincode: '636001',
          lat: 11.66,
          lng: 78.14
        }
      }
    });
    const wr1 = createReqRes.data.data.workRequest;
    console.log(`✓ Created Work Request ${wr1.requestId} (ID: ${wr1._id})`);
    console.log(`  - preferredWorkerId: ${wr1.preferredWorkerId}`);
    console.log(`  - preferredStatus: ${wr1.preferredStatus}`);
    console.log(`  - assignmentHistory:`, wr1.assignmentHistory);

    if (wr1.preferredStatus !== 'PENDING') throw new Error('Expected preferredStatus to be PENDING');
    if (wr1.preferredWorkerId !== workerAUser._id) throw new Error('Expected preferredWorkerId to match Master A');

    // Verify Isolation: Master A can see it, Master B CANNOT see it yet!
    const workerAAvailable = await request(`${API_BASE}/work-requests?scope=available`, {
      headers: { Authorization: `Bearer ${workerAToken}` }
    });
    const foundByA = workerAAvailable.data.data.requests.some((r) => r._id === wr1._id);
    console.log(`✓ Master A sees preferred request in available: ${foundByA}`);
    if (!foundByA) throw new Error('Master A should see their preferred direct request');

    const workerBAvailable = await request(`${API_BASE}/work-requests?scope=available`, {
      headers: { Authorization: `Bearer ${workerBToken}` }
    });
    const foundByB = workerBAvailable.data.data.requests.some((r) => r._id === wr1._id);
    console.log(`✓ Master B DOES NOT see preferred request while pending: ${!foundByB}`);
    if (foundByB) throw new Error('Master B must NOT see Master A’s pending preferred request');

    // TEST CASE 3: Master A Rejects the Request
    console.log('\n--- TEST CASE 3: Master A Declines Request ---');
    const declineRes = await request(`${API_BASE}/work-requests/${wr1._id}/decline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerAToken}` },
      body: { reason: 'Fully occupied with another loom fitting this week' }
    });
    const declinedWr = declineRes.data.data.workRequest;
    console.log(`✓ Master A successfully declined. preferredStatus: ${declinedWr.preferredStatus}`);
    console.log(`  - Reason: "${declinedWr.preferredDeclinedReason}"`);
    console.log(`  - Excluded Worker IDs:`, declinedWr.excludedWorkerIds);
    console.log(`  - Assignment History:`, declinedWr.assignmentHistory);

    if (declinedWr.preferredStatus !== 'DECLINED') throw new Error('Expected preferredStatus to be DECLINED');
    if (!declinedWr.excludedWorkerIds.includes(workerAUser._id)) throw new Error('Master A should be in excludedWorkerIds');

    // Verify Weaver details view shows DECLINED status
    const weaverView = await request(`${API_BASE}/work-requests/${wr1._id}`, {
      headers: { Authorization: `Bearer ${weaverToken}` }
    });
    console.log(`✓ Weaver inspects request: preferredStatus is "${weaverView.data.data.workRequest.preferredStatus}"`);
    console.log(`  - Weaver informed that Master A declined: "${weaverView.data.data.workRequest.preferredDeclinedReason}"`);

    // TEST CASE 4: Weaver Acknowledges and Allows Other Masters
    console.log('\n--- TEST CASE 4: Weaver Allows Other Masters ---');
    const allowRes = await request(`${API_BASE}/work-requests/${wr1._id}/allow-other-masters`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${weaverToken}` },
      body: {}
    });
    const releasedWr = allowRes.data.data.workRequest;
    console.log(`✓ Weaver released request to other masters. preferredStatus: ${releasedWr.preferredStatus}`);
    console.log(`  - Assignment History:`, releasedWr.assignmentHistory);

    if (releasedWr.preferredStatus !== 'RELEASED') throw new Error('Expected preferredStatus to be RELEASED');

    // Now Master B SHOULD see it in available, but Master A must STILL NOT see it (excluded!)
    const workerBCheck = await request(`${API_BASE}/work-requests?scope=available`, {
      headers: { Authorization: `Bearer ${workerBToken}` }
    });
    const foundByBNow = workerBCheck.data.data.requests.some((r) => r._id === wr1._id);
    console.log(`✓ Master B now sees the released request in available: ${foundByBNow}`);
    if (!foundByBNow) throw new Error('Master B should now see the released request');

    const workerACheck = await request(`${API_BASE}/work-requests?scope=available`, {
      headers: { Authorization: `Bearer ${workerAToken}` }
    });
    const foundByAStill = workerACheck.data.data.requests.some((r) => r._id === wr1._id);
    console.log(`✓ Rejected Master A is excluded and CANNOT see it: ${!foundByAStill}`);
    if (foundByAStill) throw new Error('Rejected Master A must remain excluded');

    // TEST CASE 5: Master B Accepts and Submits Final Charges
    console.log('\n--- TEST CASE 5: Master B Accepts Request ---');
    const masterBCharges = await request(`${API_BASE}/work-requests/${wr1._id}/master-charges`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerBToken}` },
      body: {
        selectedDate: '2026-10-20',
        petrolAllowance: 300,
        viluthuCharge: 200,
        notes: 'Will bring extra nylon harness cords'
      }
    });
    const acceptedWr = masterBCharges.data.data.workRequest;
    console.log(`✓ Master B accepted request ${acceptedWr.requestId} (Same ID maintained!)`);
    console.log(`  - Assigned Worker: ${acceptedWr.assignedWorkerId}`);
    console.log(`  - Status: ${acceptedWr.status}`);
    console.log(`  - Final Amount: ₹${acceptedWr.finalAmount}`);
    console.log(`  - Assignment History:`, acceptedWr.assignmentHistory);

    if (acceptedWr.assignedWorkerId !== workerBUser._id) throw new Error('Master B should be assigned');
    if (acceptedWr.status !== 'FINAL_CHARGES_PENDING_USER') throw new Error('Status should be FINAL_CHARGES_PENDING_USER');

    // Weaver confirms final charges
    const weaverConfirmRes = await request(`${API_BASE}/work-requests/${wr1._id}/user-confirm-final`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${weaverToken}` }
    });
    console.log(`✓ Weaver confirmed final charges. Status: ${weaverConfirmRes.data.data.workRequest.status}`);
    if (weaverConfirmRes.data.data.workRequest.status !== 'SCHEDULED') throw new Error('Status should be SCHEDULED');

    // TEST CASE 6: User Selects "No Preference"
    console.log('\n--- TEST CASE 6: User Submits with No Preference ---');
    const noPrefRes = await request(`${API_BASE}/work-requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${weaverToken}` },
      body: {
        items: [{ serviceId: service._id, optionKey: service.options[0].optionKey, inputValue: 8 }],
        quantity: 1,
        preferredDate1: '2026-10-25',
        preferredDate2: '2026-10-28',
        location: {
          address: '50 Handloom Avenue',
          city: 'Salem',
          district: 'Salem',
          pincode: '636001',
          lat: 11.66,
          lng: 78.14
        }
      }
    });
    const wrNoPref = noPrefRes.data.data.workRequest;
    console.log(`✓ Created No-Preference Request ${wrNoPref.requestId}`);
    console.log(`  - preferredWorkerId: ${wrNoPref.preferredWorkerId || 'null (correct)'}`);
    console.log(`  - preferredStatus: ${wrNoPref.preferredStatus}`);

    if (wrNoPref.preferredStatus !== 'NONE') throw new Error('Expected preferredStatus to be NONE for no preference');
    if (wrNoPref.preferredWorkerId) throw new Error('Expected preferredWorkerId to be null/undefined');

    // Both active masters can see no-preference request
    const bCheckNoPref = await request(`${API_BASE}/work-requests?scope=available`, {
      headers: { Authorization: `Bearer ${workerBToken}` }
    });
    const foundNoPref = bCheckNoPref.data.data.requests.some((r) => r._id === wrNoPref._id);
    console.log(`✓ Available to cluster masters immediately: ${foundNoPref}`);
    if (!foundNoPref) throw new Error('No-preference request should be available to cluster masters');

    // TEST CASE 2: User Selects Master A and Master A Directly Accepts
    console.log('\n--- TEST CASE 2: Preferred Master A Accepts Directly ---');
    const wr2Res = await request(`${API_BASE}/work-requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${weaverToken}` },
      body: {
        items: [{ serviceId: service._id, optionKey: service.options[0].optionKey, inputValue: 14 }],
        quantity: 1,
        preferredMasterId: workerAUser._id,
        preferredDate1: '2026-10-27',
        preferredDate2: '2026-10-29',
        location: {
          address: '77 Master Street',
          city: 'Salem',
          district: 'Salem',
          pincode: '636001',
          lat: 11.66,
          lng: 78.14
        }
      }
    });
    const wr2 = wr2Res.data.data.workRequest;

    const masterAAcceptRes = await request(`${API_BASE}/work-requests/${wr2._id}/master-charges`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerAToken}` },
      body: {
        selectedDate: '2026-10-27',
        petrolAllowance: 250,
        viluthuCharge: 150,
        notes: 'Confirmed for Oct 27'
      }
    });
    const wr2Accepted = masterAAcceptRes.data.data.workRequest;
    console.log(`✓ Master A accepted directly. preferredStatus: ${wr2Accepted.preferredStatus}`);
    console.log(`  - Assigned Worker: ${wr2Accepted.assignedWorkerId}`);
    console.log(`  - Status: ${wr2Accepted.status}`);
    console.log(`  - Final Amount: ₹${wr2Accepted.finalAmount}`);

    if (wr2Accepted.preferredStatus !== 'ACCEPTED') throw new Error('Expected preferredStatus to be ACCEPTED');
    if (wr2Accepted.assignedWorkerId !== workerAUser._id) throw new Error('Master A should be assigned');

    console.log('\n================================================================');
    console.log('  ALL 7 END-TO-END PREFERRED MASTER TEST CASES PASSED PERFECTLY!');
    console.log('================================================================\n');
  } catch (error) {
    console.error('\n❌ TEST RUN FAILED:', error.data || error.message);
    process.exit(1);
  }
}

runE2ETests();
