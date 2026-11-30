const mongoose = require('mongoose');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const Station = require('./models/Station');
const City = require('./models/City');
const seedCity = require('./utils/seedCity');

dotenv.config();

connectDB();

const citiesData = require('./data/cities');

const importData = async () => {
    try {
        // Clear existing data
        await Station.deleteMany();
        await City.deleteMany();
        console.log('Cleared existing data...');

        for (const cityData of citiesData) {
            const { city, stations } = await seedCity(cityData);
            console.log(`Created city: ${city.name}`);
            console.log(`  → Inserted ${stations.length} stations`);
        }

        console.log('\n✅ All data imported successfully!');
        process.exit();
    } catch (error) {
        console.error('Error importing data:', error);
        process.exit(1);
    }
};

const destroyData = async () => {
    try {
        await Station.deleteMany();
        await City.deleteMany();
        console.log('✅ Data Destroyed!');
        process.exit();
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
};

if (process.argv[2] === '-d') {
    destroyData();
} else {
    importData();
}
