import jwt from 'jsonwebtoken';

const isAuth = (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: 'Authentication required.' });
  if (!process.env.JWT_SECRET)
    return res.status(503).json({ message: 'Authentication is not configured.' });

  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!claims.userId) return res.status(401).json({ message: 'Invalid session.' });
    req.userId = claims.userId;
    return next();
  } catch {
    return res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
};

export default isAuth;
