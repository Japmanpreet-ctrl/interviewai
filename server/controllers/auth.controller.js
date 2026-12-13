import genToken from '../config/token.js';
import User from '../models/user.model.js';
import { verifyFirebaseIdToken } from '../services/firebaseToken.service.js';

export const googleAuth = async (req, res) => {
  try {
    const { idToken } = req.body;
    if (typeof idToken !== 'string' || idToken.length > 10000) {
      return res.status(400).json({ message: 'A valid Firebase ID token is required.' });
    }
    const identity = await verifyFirebaseIdToken(idToken);
    let user = await User.findOne({
      $or: [{ firebaseUid: identity.uid }, { email: identity.email }],
    });
    if (!user) {
      user = await User.create({
        firebaseUid: identity.uid,
        name: identity.name.slice(0, 120),
        email: identity.email,
      });
    } else if (user.firebaseUid !== identity.uid) {
      user.firebaseUid = identity.uid;
      user.name = identity.name.slice(0, 120);
      await user.save();
    }
    let token = await genToken(user._id);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json(user);
  } catch (error) {
    console.error('Google authentication failed:', error.message);
    return res.status(401).json({ message: 'Google authentication failed. Please sign in again.' });
  }
};

export const logOut = async (req, res) => {
  try {
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });
    return res.status(200).json({ message: 'LogOut Successfully' });
  } catch (error) {
    console.error('Logout failed:', error.message);
    return res.status(500).json({ message: 'Could not complete logout.' });
  }
};
