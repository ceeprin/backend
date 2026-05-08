// server.js - Crystal Lab Backend API with .env Support
// MUST be first line to load environment variables
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

// Initialize express app
const app = express();
app.use(cors());
app.use(express.json());

// ============================================
// LOAD ENVIRONMENT VARIABLES FROM .env FILE
// ============================================
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const PORT = process.env.PORT || 3001;

// Debug: Check if .env loaded correctly (remove in production)
console.log('=========================================');
console.log('📋 ENVIRONMENT VARIABLES CHECK');
console.log('=========================================');
console.log(`✅ SUPABASE_URL: ${supabaseUrl ? 'LOADED ✓' : 'MISSING ✗'}`);
console.log(`✅ SUPABASE_ANON_KEY: ${supabaseKey ? 'LOADED ✓' : 'MISSING ✗'}`);
console.log(`✅ PORT: ${PORT}`);
console.log('=========================================\n');

// Validate required variables
if (!supabaseUrl || !supabaseKey) {
    console.error('❌ ERROR: Missing required environment variables!');
    console.error('Please ensure .env file exists with SUPABASE_URL and SUPABASE_ANON_KEY');
    process.exit(1);
}

// Initialize Supabase client
const supabase = createClient(supabaseUrl, supabaseKey);

// ============================================
// TEST ROUTES
// ============================================

// Root endpoint - API info
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Crystal Lab Pathologists API',
        version: '1.0.0',
        environment: {
            supabase_connected: !!supabaseUrl,
            port: PORT
        },
        endpoints: {
            'GET /': 'API Information',
            'GET /api/health': 'Health check',
            'GET /api/orders': 'Get all test orders',
            'GET /api/patients': 'Get all patients',
            'POST /api/patients': 'Add new patient',
            'POST /api/book-collection': 'Book home collection',
            'PUT /api/orders/:id/status': 'Update order status',
            'DELETE /api/orders/:id': 'Delete order'
        }
    });
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        // Simple query to test database connection
        const { error } = await supabase.from('test_orders').select('count', { count: 'exact', head: true });
        
        if (error && !error.message.includes('does not exist')) {
            throw error;
        }
        
        res.json({
            success: true,
            message: 'API is running',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'API is running but database connection failed',
            error: error.message
        });
    }
});

// ============================================
// ORDERS ROUTES
// ============================================

// Get all test orders
app.get('/api/orders', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('test_orders')
            .select('*')
            .order('order_date', { ascending: false });
        
        if (error) throw error;
        
        res.json({
            success: true,
            count: data?.length || 0,
            data: data || []
        });
    } catch (error) {
        console.error('Error fetching orders:', error.message);
        res.status(500).json({
            success: false,
            error: error.message,
            hint: 'Make sure the "test_orders" table exists in Supabase'
        });
    }
});

// Get single order by ID
app.get('/api/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabase
            .from('test_orders')
            .select('*')
            .eq('id', id)
            .single();
        
        if (error) throw error;
        
        if (!data) {
            return res.status(404).json({
                success: false,
                error: 'Order not found'
            });
        }
        
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Update order status
app.put('/api/orders/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const validStatuses = ['pending', 'processing', 'completed', 'cancelled', 'delivered'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                error: `Invalid status. Use: ${validStatuses.join(', ')}`
            });
        }
        
        const { data, error } = await supabase
            .from('test_orders')
            .update({ 
                status: status,
                updated_at: new Date()
            })
            .eq('id', id)
            .select();
        
        if (error) throw error;
        
        res.json({
            success: true,
            message: `Order status updated to ${status}`,
            data: data[0]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Delete order
app.delete('/api/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { error } = await supabase
            .from('test_orders')
            .delete()
            .eq('id', id);
        
        if (error) throw error;
        
        res.json({
            success: true,
            message: 'Order deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// PATIENTS ROUTES
// ============================================

// Get all patients
app.get('/api/patients', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('patients')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        res.json({
            success: true,
            count: data?.length || 0,
            data: data || []
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Add new patient
app.post('/api/patients', async (req, res) => {
    try {
        const { full_name, email, phone, date_of_birth } = req.body;
        
        // Validation
        if (!full_name || !email || !phone) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: full_name, email, phone'
            });
        }
        
        const { data, error } = await supabase
            .from('patients')
            .insert([{
                full_name,
                email,
                phone,
                date_of_birth: date_of_birth || null
            }])
            .select();
        
        if (error) throw error;
        
        console.log(`✅ New patient added: ${full_name} (${phone})`);
        
        res.json({
            success: true,
            message: 'Patient added successfully',
            data: data[0]
        });
    } catch (error) {
        if (error.message.includes('duplicate key')) {
            return res.status(409).json({
                success: false,
                error: 'Patient with this email or phone already exists'
            });
        }
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get patient by ID
app.get('/api/patients/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabase
            .from('patients')
            .select('*')
            .eq('id', id)
            .single();
        
        if (error) throw error;
        
        res.json({
            success: true,
            data: data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// BOOKING ROUTES
// ============================================

// Book home collection
app.post('/api/book-collection', async (req, res) => {
    try {
        const { name, phone, address, preferred_date, test_name, notes } = req.body;
        
        // Validation
        if (!name || !phone || !address) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: name, phone, address'
            });
        }
        
        // Generate unique order number
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 1000);
        const orderNumber = `LAB-${timestamp}-${random}`;
        
        // Create the order
        const { data, error } = await supabase
            .from('test_orders')
            .insert([{
                order_number: orderNumber,
                patient_id: null,
                test_name: test_name || 'General Checkup',
                status: 'pending',
                notes: `Customer: ${name}\nPhone: ${phone}\nAddress: ${address}\nPreferred Date: ${preferred_date || 'ASAP'}\nAdditional Notes: ${notes || 'None'}`
            }])
            .select();
        
        if (error) throw error;
        
        // Log the booking for tracking
        console.log(`\n📞 =======================================`);
        console.log(`📞 NEW HOME COLLECTION BOOKING`);
        console.log(`📞 =======================================`);
        console.log(`📋 Order Number: ${orderNumber}`);
        console.log(`👤 Customer: ${name}`);
        console.log(`📱 Phone: ${phone}`);
        console.log(`📍 Address: ${address}`);
        console.log(`📅 Preferred Date: ${preferred_date || 'ASAP'}`);
        console.log(`🧪 Test: ${test_name || 'General Checkup'}`);
        console.log(`📝 Notes: ${notes || 'None'}`);
        console.log(`📞 =======================================\n`);
        
        res.json({
            success: true,
            message: `Thank you ${name}! Your home collection request has been received.`,
            orderNumber: orderNumber,
            data: data[0]
        });
    } catch (error) {
        console.error('Booking error:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// DEMO DATA ROUTE
// ============================================

// Add sample data (for testing)
app.post('/api/demo-data', async (req, res) => {
    try {
        // Sample patients
        const samplePatients = [
            { full_name: 'John Mwangi', email: 'john@example.com', phone: '0712345678', date_of_birth: '1985-06-15' },
            { full_name: 'Jane Wanjiku', email: 'jane@example.com', phone: '0722222222', date_of_birth: '1990-03-20' },
            { full_name: 'Peter Omondi', email: 'peter@example.com', phone: '0733333333', date_of_birth: '1988-11-08' }
        ];
        
        // Sample orders
        const sampleOrders = [
            { order_number: 'LAB-001', test_name: 'Complete Blood Count', status: 'completed' },
            { order_number: 'LAB-002', test_name: 'Liver Function Test', status: 'processing' },
            { order_number: 'LAB-003', test_name: 'Blood Sugar Test', status: 'pending' },
            { order_number: 'LAB-004', test_name: 'Thyroid Profile', status: 'completed' },
            { order_number: 'LAB-005', test_name: 'Lipid Profile', status: 'processing' }
        ];
        
        let patientsAdded = 0;
        let ordersAdded = 0;
        
        // Add patients
        for (const patient of samplePatients) {
            const { error } = await supabase
                .from('patients')
                .upsert(patient, { onConflict: 'email' });
            
            if (!error) patientsAdded++;
        }
        
        // Add orders
        for (const order of sampleOrders) {
            const { error } = await supabase
                .from('test_orders')
                .upsert(order, { onConflict: 'order_number' });
            
            if (!error) ordersAdded++;
        }
        
        res.json({
            success: true,
            message: 'Demo data added successfully',
            patients_added: patientsAdded,
            orders_added: ordersAdded
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
    console.log(`\n=========================================`);
    console.log(`🚀 Crystal Lab Backend API`);
    console.log(`=========================================`);
    console.log(`📡 Server running on: http://localhost:${PORT}`);
    console.log(`🏠 API info: http://localhost:${PORT}/`);
    console.log(`💚 Health check: http://localhost:${PORT}/api/health`);
    console.log(`📋 Orders: http://localhost:${PORT}/api/orders`);
    console.log(`👥 Patients: http://localhost:${PORT}/api/patients`);
    console.log(`=========================================\n`);
});