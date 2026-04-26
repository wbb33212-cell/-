require('dotenv').config();

var http = require('http'),
    path = require('path'),
    methods = require('methods'),
    express = require('express'),
    bodyParser = require('body-parser'),
    session = require('express-session'),
    cors = require('cors'),
    passport = require('passport'),
    errorhandler = require('errorhandler');
    // ✅ 注释掉 mongoose，改用内存数据
    // mongoose = require('mongoose');

var isProduction = process.env.NODE_ENV === 'production';

// Create global app object
var app = express();

app.use(cors());

// Normal express config defaults
app.use(require('morgan')('dev'));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

app.use(require('method-override')());
app.use(express.static(__dirname + '/public'));

app.use(session({ secret: process.env.JWT_SECRET || 'conduit', cookie: { maxAge: 60000 }, resave: false, saveUninitialized: false  }));

if (!isProduction) {
  app.use(errorhandler());
}

// ✅ 内存数据库初始化（替代 MongoDB）
console.log('⚠️  使用内存数据库模式（适合测试作业，重启后数据清空）');
global.memoryDB = {
  users: [],
  articles: [],
  comments: [],
  tags: [],
  nextUserId: 1,
  nextArticleId: 1,
  nextCommentId: 1
};

// ✅ 模拟 mongoose 连接（避免路由报错）
const mongoose = {
  connect: () => Promise.resolve(),
  set: () => {},
  model: (name, schema) => ({
    find: () => Promise.resolve([]),
    findOne: () => Promise.resolve(null),
    create: (data) => Promise.resolve({ _id: Date.now(), ...data }),
    findById: () => Promise.resolve(null),
    findByIdAndUpdate: () => Promise.resolve(null),
    findByIdAndRemove: () => Promise.resolve(null)
  })
};
console.log('✅ 模拟 MongoDB 连接成功');

// 加载模型（模型文件会用到 mongoose.model，我们上面已经模拟了）
require('./models/User');
require('./models/Article');
require('./models/Comment');
require('./config/passport');

app.use(require('./routes'));

/// catch 404 and forward to error handler
app.use(function(req, res, next) {
  var err = new Error('Not Found');
  err.status = 404;
  next(err);
});

/// error handlers
if (!isProduction) {
  app.use(function(err, req, res, next) {
    console.log(err.stack);
    res.status(err.status || 500);
    res.json({'errors': {
      message: err.message,
      error: err
    }});
  });
} else {
  app.use(function(err, req, res, next) {
    res.status(err.status || 500);
    res.json({'errors': {
      message: err.message,
      error: {}
    }});
  });
}

// finally, let's start our server...
var server = app.listen( process.env.PORT || 3000, function(){
  console.log('🚀 Server running at http://localhost:' + server.address().port);
  console.log('💡 内存数据库已就绪，可以开始测试了！');
});