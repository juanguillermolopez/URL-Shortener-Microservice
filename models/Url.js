const mongoose = require('mongoose');

const urlSchema = new mongoose.Schema({
  original_url: {
    type: String,
    required: true,
    trim: true
  },
  short_url: {
    type: Number,
    required: true,
    unique: true
  }
}, {
  timestamps: true
});

// Static method to get the next short URL number
urlSchema.statics.getNextShortUrl = async function() {
  const lastUrl = await this.findOne().sort({ short_url: -1 });
  return lastUrl ? lastUrl.short_url + 1 : 1;
};

module.exports = mongoose.model('Url', urlSchema);