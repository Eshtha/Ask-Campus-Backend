import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const port = process.env.PORT || 5000;

connectDB()
  .then(() => {
    createApp().listen(port, () => console.log(`AskCampus API listening on port ${port}`));
  })
  .catch((error) => {
    console.error('Failed to start AskCampus:', error.message);
    process.exit(1);
  });
