const Joi = require('joi');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');

const registerValidation = (req, res, next) => {
    const schema = Joi.object({
        name: Joi.string().required().messages({
            'string.empty': 'Name is required',
            'any.required': 'Name is required'
        }),
        email: Joi.string().email().required().messages({
            'string.email': 'Please include a valid email',
            'string.empty': 'Email is required',
            'any.required': 'Email is required'
        }),
        password: Joi.string().min(6).required().messages({
            'string.min': 'Password must be at least 6 characters',
            'string.empty': 'Password is required',
            'any.required': 'Password is required'
        })
        // No `type`: every account starts as a user. Joi rejects unknown keys, so a
        // request asking for admin gets 400. Admins are made with scripts/makeAdmin.js.
    });

    const { error } = schema.validate(req.body);

    if (error) {
        res.status(400);
        throw new Error(error.details[0].message);
    }

    next();
};

const loginValidation = (req, res, next) => {
    const schema = Joi.object({
        email: Joi.string().email().required().messages({
            'string.email': 'Please include a valid email',
            'string.empty': 'Email is required',
            'any.required': 'Email is required'
        }),
        password: Joi.string().required().messages({
            'string.empty': 'Password is required',
            'any.required': 'Password is required'
        })
    });

    const { error } = schema.validate(req.body);

    if (error) {
        res.status(400);
        throw new Error(error.details[0].message);
    }

    next();
};

const protect = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
        res.status(401);
        throw new Error('Not authorized, no token');
    }

    let decoded;
    try {
        decoded = jwt.verify(header.slice('Bearer '.length), process.env.JWT_SECRET);
    } catch {
        res.status(401);
        throw new Error('Not authorized, invalid token');
    }

    // A valid signature is not enough: the account must still exist and not be blocked.
    const user = mongoose.isValidObjectId(decoded.id)
        ? await User.findById(decoded.id).select('-password')
        : null;
    if (!user) {
        res.status(401);
        throw new Error('Not authorized, user not found');
    }
    if (user.isBlocked) {
        res.status(401);
        throw new Error('User is blocked');
    }

    req.user = user;
    next();   // outside any try: errors from later handlers keep their own status
});

const admin = (req, res, next) => {
    if (req.user && req.user.type === 'admin') {
        next();
    } else {
        res.status(403);
        throw new Error('Not authorized as an admin');
    }
};

const user = (req, res, next) => {
    if (req.user && req.user.type === 'user') {
        next();
    } else {
        res.status(403);
        throw new Error('Not authorized as a user');
    }
};

module.exports = { registerValidation, loginValidation, protect, admin, user };
