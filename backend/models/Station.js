const mongoose = require('mongoose');

const stationSchema = mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    city: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'City',
        required: true
    },
    lines: [{
        line: {
            type: String,
            required: true
        },
        sequence: {
            type: Number,
            required: true
        },
        // Optional measured data for the segment to the next station on this line.
        // Without it routing assumes 2 min and 1.5 km (routing/graph.js).
        minutesToNext: { type: Number, min: 0 },
        kmToNext: { type: Number, min: 0 }
    }],
    isInterchange: {
        type: Boolean,
        default: false
    },
    x: {
        type: Number,
        required: true,
        default: 0
    },
    y: {
        type: Number,
        required: true,
        default: 0
    }
}, {
    timestamps: true
});

// Compound unique index: station name must be unique within a city
stationSchema.index({ name: 1, city: 1 }, { unique: true });

module.exports = mongoose.model('Station', stationSchema);
