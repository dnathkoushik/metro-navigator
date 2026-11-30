const asyncHandler = require('express-async-handler');
const City = require('../models/City');
const Station = require('../models/Station');
const { invalidate } = require('../routing/cache');
const User = require('../models/User');

// @desc    Add a station to a city
// @route   POST /api/admin/stations
// @access  Private/Admin
// The old version dropped `city`, which the model requires, so every add failed.
const addStation = asyncHandler(async (req, res) => {
    const { city: slug, name, lines, x, y } = req.body;

    const city = await City.findOne({ slug });
    if (!city) {
        res.status(404);
        throw new Error(`City not found: ${slug}`);
    }
    if (await Station.exists({ city: city._id, name })) {
        res.status(400);
        throw new Error(`Station already exists in ${city.name}`);
    }
    for (const l of lines) {
        const taken = await Station.exists({ city: city._id, lines: { $elemMatch: { line: l.line, sequence: l.sequence } } });
        if (taken) {
            res.status(400);
            throw new Error(`Sequence ${l.sequence} on ${l.line} is already taken in ${city.name}`);
        }
    }

    let station;
    try {
        station = await Station.create({ name, city: city._id, lines, isInterchange: lines.length > 1, x, y });
    } catch (error) {
        if (error.code === 11000) {            // a concurrent add of the same name
            res.status(400);
            throw new Error(`Station already exists in ${city.name}`);
        }
        throw error;
    }
    await City.updateOne({ _id: city._id }, { $inc: { totalStations: 1 } });
    invalidate(city._id);

    res.status(201).json({
        _id: station._id,
        name: station.name,
        city: city.slug,
        lines: station.lines,
        isInterchange: station.isInterchange
    });
});

// @desc    Delete a station
// @route   DELETE /api/admin/stations/:id
// @access  Private/Admin
const deleteStation = asyncHandler(async (req, res) => {
    const station = await Station.findById(req.params.id);

    if (station) {
        await station.deleteOne();
        await City.updateOne({ _id: station.city }, { $inc: { totalStations: -1 } });
        invalidate(station.city);
        res.status(200).json({ message: 'Station removed' });
    } else {
        res.status(404);
        throw new Error('Station not found');
    }
});

// @desc    Block a customer (user)
// @route   PUT /api/admin/users/:id/block
// @access  Private/Admin
const blockUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if (user && user.type === 'admin') {
        res.status(400);
        throw new Error('Admin accounts cannot be blocked');
    }
    if (user) {
        user.isBlocked = !user.isBlocked;
        const updatedUser = await user.save();
        res.status(200).json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            isBlocked: updatedUser.isBlocked,
            message: updatedUser.isBlocked ? 'User blocked' : 'User unblocked'
        });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
});

module.exports = {
    addStation,
    deleteStation,
    blockUser
};
