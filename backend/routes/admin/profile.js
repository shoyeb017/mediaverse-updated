
const express = require("express");
const router = express.Router();

const pool = require('../db');



//------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// route for ADMIN PROFILE
//------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

router.post('/', async (req, res) => {
    const { user_id } = req.body;
    let client;
    try {
        client = await pool.connect();
        if (!client) {
            res.status(500).send("Connection Error");
            return;
        }

        const result = await client.query(
            `SELECT * FROM ADMIN WHERE ADMIN_ID = $1`,
            [user_id]
        );

        if (result.rows.length) {
            res.send(result.rows[0]);
        } else {
            res.status(404).send("User not found");
        }
    } catch (err) {
        console.error("Error during database query: ", err);
        res.status(500).send("Internal Server Error");
    } finally {
        if (client) {
            client.release();
        }
    }
});

//------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// route for ADMIN PROFILE UPDATE
//------------------------------------------------------------------------------------------------------------------------------------------------------------------------------

router.post('/update', async (req, res) => {
    const { user_id, name, dob, email, city, street, house, phone } = req.body;

    if (!user_id || !name || !dob || !email || !city || !street || !house || !phone) {
        return res.status(400).json({ message: "All fields are required" });
    }

    // Log the dob value to verify its format

    // Ensure dob is in YYYY-MM-DD format
    const formattedDOB = new Date(dob).toISOString().split('T')[0];

    let client;
    try {
        client = await pool.connect();
        if (!client) {
            res.status(500).json({ message: "Connection Error" });
            return;
        }

        const result = await client.query(
            `UPDATE ADMIN SET name = $1, dob = $2, email = $3, city = $4, street = $5, house = $6, phone = $7 WHERE ADMIN_ID = $8`,
            [name, formattedDOB, email, city, street, house, phone, user_id]
        );

        const updatedProfile = { user_id, name, dob: formattedDOB, email, city, street, house, phone };
        res.status(200).json(updatedProfile);

    } catch (err) {
        console.error("Error during database query: ", err);
        res.status(500).json({ message: "Internal Server Error" });
    } finally {
        if (client) {
            client.release();
        }
    }
});



module.exports = router;
