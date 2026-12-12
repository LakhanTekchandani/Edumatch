const router = require('express').Router();
const auth = require('../controllers/authControllers');
const { requireAuth } = require('../services/auth');

router.post('/register', auth.registerUser);
router.post('/login', auth.loginUser);
router.post('/verify', auth.verifyOTP);
router.post('/forgot-password', auth.requestReset);
router.post('/reset-password', auth.resetPassword);
router.get('/session', requireAuth, auth.getSession);
router.patch('/session', requireAuth, auth.updateAccount);

module.exports = router;
