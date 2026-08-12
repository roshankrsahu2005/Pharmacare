const express = require('express');
const cors = require('cors');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Initialize Supabase configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("CRITICAL ERROR: SUPABASE_URL or SUPABASE_ANON_KEY is not defined in .env file.");
  process.exit(1);
}

// Helper: Get Supabase client with user context if token is present
const getSupabaseClient = (req) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      },
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false
    }
  });
};

// Serving static files from frontend folder
app.use(express.static(path.join(__dirname, '../frontend')));

// ================= API ROUTES =================

// Public config endpoint for frontend Supabase Realtime client setup
app.get('/api/config', (req, res) => {
  res.json({
    supabaseUrl,
    supabaseAnonKey
  });
});

// Authentication: Register User
app.post('/api/auth/register', async (req, res) => {
  const { name, email, phone, password, diseases } = req.body;
  const supabase = getSupabaseClient(req);

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          phone,
          diseases
        }
      }
    });

    if (error) throw error;

    // Check if signUp auto-signs in the user (depends on Supabase settings, default usually does unless email confirmation is required)
    const session = data.session;
    const user = data.user;

    res.status(201).json({
      message: "Registration successful!",
      token: session ? session.access_token : `mock-token-${email}`, // Fallback if confirmation is active
      user: {
        id: user.id,
        name,
        email,
        phone,
        diseases
      }
    });
  } catch (error) {
    console.error("Register Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Authentication: Login User
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const supabase = getSupabaseClient(req);

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { session, user } = data;

    // Fetch user profile details
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    const profileData = profile || {};

    res.json({
      message: "Login successful!",
      token: session.access_token,
      user: {
        id: user.id,
        email: user.email,
        name: profileData.name || user.user_metadata?.name || "User",
        phone: profileData.phone || user.user_metadata?.phone || "",
        diseases: profileData.diseases || user.user_metadata?.diseases || ""
      }
    });
  } catch (error) {
    console.error("Login Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Authentication: Get Profile Details
app.get('/api/auth/me', async (req, res) => {
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Session expired or invalid token." });
    }

    // Fetch details from profiles table
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: profile ? profile.name : (user.user_metadata?.name || "User"),
        phone: profile ? profile.phone : (user.user_metadata?.phone || ""),
        diseases: profile ? profile.diseases : (user.user_metadata?.diseases || "")
      }
    });
  } catch (error) {
    console.error("Get Profile Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Authentication: Update Profile Details
app.put('/api/auth/update', async (req, res) => {
  const { name, phone, diseases, password } = req.body;
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Invalid session." });
    }

    // 1. Update password if provided
    if (password) {
      const { error: passErr } = await supabase.auth.updateUser({ password });
      if (passErr) throw passErr;
    }

    // 2. Update profiles table
    const { data: updatedProfile, error: profileErr } = await supabase
      .from('profiles')
      .update({
        name,
        phone,
        diseases
      })
      .eq('id', user.id)
      .select()
      .single();

    if (profileErr) throw profileErr;

    res.json({
      message: "Profile updated successfully!",
      user: {
        id: user.id,
        email: user.email,
        name: updatedProfile.name,
        phone: updatedProfile.phone,
        diseases: updatedProfile.diseases
      }
    });
  } catch (error) {
    console.error("Update Profile Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// ================= BOOKING APPOINTMENTS ROUTES =================

// Create Booking
app.post('/api/bookings', async (req, res) => {
  const { patient_name, phone, date, doctor, time_slot } = req.body;
  const supabase = getSupabaseClient(req);

  try {
    // Optional check: link to logged-in user if token is valid
    const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        user_id: user ? user.id : null,
        patient_name,
        phone,
        date,
        doctor,
        time_slot,
        status: 'confirmed'
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      message: "Appointment booked successfully!",
      bookingId: data.id
    });
  } catch (error) {
    console.error("Booking Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Retrieve Bookings (for logged-in user)
app.get('/api/bookings/my-bookings', async (req, res) => {
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Session expired." });
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({
      bookings: data
    });
  } catch (error) {
    console.error("Get Bookings Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Cancel Booking
app.put('/api/bookings/:id/cancel', async (req, res) => {
  const { id } = req.params;
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Session expired." });
    }

    const { data, error } = await supabase
      .from('bookings')
      .update({ status: 'Cancelled' })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      message: "Appointment cancelled successfully.",
      booking: data
    });
  } catch (error) {
    console.error("Cancel Booking Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// ================= MEDICINE ORDERS ROUTES =================

// Create Order (Checkout)
app.post('/api/orders', async (req, res) => {
  const { items, total } = req.body;
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Session expired." });
    }

    const { data, error } = await supabase
      .from('orders')
      .insert({
        user_id: user.id,
        items, // JSON array
        total,
        status: 'processing'
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      message: "Order placed successfully!",
      orderId: data.id
    });
  } catch (error) {
    console.error("Create Order Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Retrieve Orders (for logged-in user)
app.get('/api/orders/my-orders', async (req, res) => {
  const supabase = getSupabaseClient(req);

  try {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return res.status(401).json({ error: "Session expired." });
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({
      orders: data
    });
  } catch (error) {
    console.error("Get Orders Error:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// Fallback: Serve index.html for undefined frontend routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Start API Server
app.listen(PORT, () => {
  console.log(`PharmaCare server running on port ${PORT}`);
});
