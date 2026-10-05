const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const OTP = require("../models/OTP");


// =========================
// REGISTER USER
// =========================

const registerUser = async (req, res) => {
    try {

        const {
            fullName,
            email,
            password,
            mobileNumber,
            role
        } = req.body;


        // Validation
        if (!fullName || !email || !password || !mobileNumber || !role) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }


        // Check existing user
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "User already exists"
            });
        }


        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);


        // Create user
        const user = await User.create({
            fullName,
            email,
            passwordHash,
            mobileNumber,
            role
        });


        // Generate 6 digit OTP
        const otp = Math.floor(
            100000 + Math.random() * 900000
        );


        // Hash OTP
        const otpHash = await bcrypt.hash(
            otp.toString(),
            10
        );


        // OTP expires in 5 minutes
        const expiresAt = new Date(
            Date.now() + 5 * 60 * 1000
        );


        // Save OTP
        await OTP.create({
            userId: user._id,
            otpHash,
            purpose: "registration",
            expiresAt,
            attempts: 0,
            used: false
        });


        return res.status(201).json({
            success: true,
            message: "Registration successful. OTP sent for verification."
        });

    } catch (error) {

        console.error("Registration Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};


// =========================
// LOGIN USER
// =========================

const loginUser = async (req, res) => {
    try {

        const {
            email,
            password,
            role
        } = req.body;


        // Validation
        if (!email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }


        // Find user
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });
        }


        // Check role
        if (user.role !== role) {
            return res.status(400).json({
                success: false,
                message: "Invalid role"
            });
        }


        // Check password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPasswordValid) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });
        }


        // Check email verification
        if (!user.isEmailVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email first"
            });
        }


        // Generate OTP
        const otp = Math.floor(
            100000 + Math.random() * 900000
        );


        // Hash OTP
        const otpHash = await bcrypt.hash(
            otp.toString(),
            10
        );


        // OTP expiry
        const expiresAt = new Date(
            Date.now() + 5 * 60 * 1000
        );


        // Save OTP
        await OTP.create({
            userId: user._id,
            otpHash,
            purpose: "login",
            expiresAt,
            attempts: 0,
            used: false
        });


        return res.status(200).json({
            success: true,
            message: "Login OTP sent successfully"
        });

    } catch (error) {

        console.error("Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};


// =========================
// VERIFY OTP
// =========================

const verifyOTP = async (req, res) => {
    try {

        const {
            email,
            otp,
            purpose
        } = req.body;


        // Validation
        if (!email || !otp || !purpose) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }


        // Find user
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "User not found"
            });
        }


        // Find latest unused OTP
        const otpData = await OTP.findOne({
            userId: user._id,
            purpose,
            used: false
        }).sort({ createdAt: -1 });


        if (!otpData) {
            return res.status(400).json({
                success: false,
                message: "OTP not found"
            });
        }


        // Check expiry
        if (new Date() > otpData.expiresAt) {
            return res.status(400).json({
                success: false,
                message: "OTP has expired"
            });
        }


        // Check OTP
        const isOTPValid = await bcrypt.compare(
            otp.toString(),
            otpData.otpHash
        );


        if (!isOTPValid) {

            otpData.attempts += 1;

            await otpData.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP"
            });
        }


        // Mark OTP as used
        otpData.used = true;

        await otpData.save();


        // =========================
        // REGISTRATION OTP
        // =========================

        if (purpose === "registration") {

            user.isEmailVerified = true;

            await user.save();

            return res.status(200).json({
                success: true,
                message: "Email verified successfully"
            });
        }


        // =========================
        // LOGIN OTP
        // =========================

        if (purpose === "login") {

            const token = jwt.sign(
                {
                    userId: user._id,
                    role: user.role
                },
                process.env.JWT_SECRET,
                {
                    expiresIn: "7d"
                }
            );


            return res.status(200).json({
                success: true,
                message: "Login successful",
                token,
                user: {
                    id: user._id,
                    fullName: user.fullName,
                    email: user.email,
                    role: user.role
                }
            });
        }


        return res.status(400).json({
            success: false,
            message: "Invalid OTP purpose"
        });

    } catch (error) {

        console.error("OTP Verification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};


// =========================
// EXPORT
// =========================

module.exports = {
    registerUser,
    loginUser,
    verifyOTP
};