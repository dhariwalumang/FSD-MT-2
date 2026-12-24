const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  age: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  course: { type: String, required: true, trim: true },
  branch: { type: String, required: true, trim: true }
}, { collection: 'students', versionKey: false });

const Student = mongoose.model('Student', studentSchema);

function validateBody(req, res, next) {
  const fields = Object.keys(req.body ?? {});
  if (!fields.length || fields.some(key => !['name', 'age', 'course', 'branch'].includes(key))) {
    return res.status(400).json({ error: 'Use only name, age, course and branch.' });
  }
  for (const key of fields) {
    const value = req.body[key];
    if (key === 'age' ? typeof value !== 'number' : typeof value !== 'string') {
      return res.status(400).json({ error: 'Invalid type for ' + key });
    }
  }
  next();
}

app.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: 'Invalid student ID' });
  }
  next();
});

app.post('/students', validateBody, async (req, res) => {
  const student = new Student(req.body);
  await student.save();
  res.status(201).json(student);
});

app.get('/students', async (req, res) => {
  res.json(await Student.find());
});

app.put('/students/:id', validateBody, async (req, res) => {
  const student = await Student.findByIdAndUpdate(
    req.params.id, { $set: req.body }, { new: true, runValidators: true }
  );
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json(student);
});

app.delete('/students/:id', async (req, res) => {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json({ message: 'Student deleted successfully' });
});

app.use((err, req, res, next) => {
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ error: err.message });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Invalid JSON request' });
  }
  console.error(err);
  res.status(500).json({ error: 'Database operation failed' });
});

mongoose.connect('mongodb://127.0.0.1:27017/studentDB', { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    app.listen(3000, '127.0.0.1', () => console.log('http://127.0.0.1:3000/students'));
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    process.exitCode = 1;
  });