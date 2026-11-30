import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import FAQ from '../models/FAQ.js';

const categoryData = [
  ['Admissions', 'Admissions, applications, and enrollment information'],
  ['Academics', 'Courses, grading, registration, and academic support'],
  ['Examinations', 'Exam schedules, forms, and results'],
  ['Fees', 'Tuition, payment deadlines, and receipts'],
  ['Attendance', 'Attendance rules and leave procedures'],
  ['Placements', 'Internships, recruitment, and career services'],
  ['Scholarships', 'Financial aid and scholarship opportunities'],
  ['Hostel', 'Accommodation and hostel services'],
  ['Library', 'Library resources and borrowing policies'],
  ['Transportation', 'Campus buses and transport passes'],
  ['Student Activities', 'Clubs, events, and campus organizations']
];

const faqData = [
  ['How do I apply for admission?', 'Visit the Admissions Office or use the official application portal during the published admission period. Required documents are the application form, academic transcripts, identity proof, and passport-size photographs.', 'Admissions', ['application', 'documents', 'admission']],
  ['What is the course registration deadline?', 'Students can register for courses during the registration window shown in the academic calendar. Requests after the deadline may require approval from the department and Academic Office.', 'Academics', ['registration', 'courses', 'deadline']],
  ['How can I check my examination timetable?', 'The examination timetable is published on the official student portal and on the Examination Office notice board. Check the portal for the latest verified schedule.', 'Examinations', ['exam', 'timetable', 'schedule']],
  ['When are semester fees due?', 'Semester fee dates are announced before the term begins and shown in the student portal. The Accounts Office should be contacted for the current exact due date.', 'Fees', ['semester', 'tuition', 'payment']],
  ['What is the minimum attendance requirement?', 'The college may require students to maintain the attendance percentage stated in the academic policy. Exact requirements vary by program, so consult the Student Handbook or department.', 'Attendance', ['minimum', 'leave', 'rules']],
  ['How do I access placement services?', 'Register through the Placement Cell portal and complete your profile. Eligible students receive notifications about internship and recruitment events.', 'Placements', ['jobs', 'internship', 'career']],
  ['Are scholarships available for students?', 'Scholarship information is available from the Scholarship Office and official portal. Eligibility, application dates, and required documents are listed for each scheme.', 'Scholarships', ['financial aid', 'fees', 'merit']],
  ['How do I apply for hostel accommodation?', 'Submit the hostel application using the student portal during the accommodation window. Allocation is subject to availability and the published hostel rules.', 'Hostel', ['room', 'accommodation', 'housing']],
  ['How many books can I borrow from the library?', 'The borrowing limit depends on student category and program. Your current allowance and due dates appear in the library account portal.', 'Library', ['books', 'borrowing', 'due']],
  ['Where can I find campus bus routes?', 'Approved campus bus routes and timings are published on the Transportation Office page and notice board. Route updates are shared through official college channels.', 'Transportation', ['bus', 'route', 'timings']],
  ['How do I join a student club?', 'Browse the Student Activities notice board or official portal to view active clubs and contact details. Membership procedures are managed by each club and its faculty advisor.', 'Student Activities', ['clubs', 'events', 'society']]
];

async function seed() {
  await connectDB();
  let admin = await User.findOne({ email: (process.env.ADMIN_EMAIL || 'admin@askcampus.local').toLowerCase() });
  if (!admin) {
    const email = process.env.ADMIN_EMAIL || 'admin@askcampus.local';
    const password = process.env.ADMIN_PASSWORD;
    if (!password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables before seeding an admin');
    admin = await User.create({ name: 'AskCampus Administrator', email, password, role: 'admin' });
  }

  await Category.deleteMany({});
  await FAQ.deleteMany({});
  const categories = {};
  for (const [name, description] of categoryData) {
    categories[name] = await Category.create({ name, description });
  }
  await FAQ.insertMany(faqData.map(([question, answer, category, keywords]) => ({
    question, answer, category: categories[category]._id, keywords,
    tags: keywords, createdBy: admin._id, updatedBy: admin._id, isPublished: true
  })));
  await FAQ.syncIndexes();
  console.log(`Seeded ${faqData.length} FAQs across ${categoryData.length} categories`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
