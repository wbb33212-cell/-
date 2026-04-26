var router = require('express').Router();
var auth = require('../auth');

// ========== 内存数据库辅助函数 ==========
const db = global.memoryDB;

// 模拟 toJSONFor 方法（简化版）
function toJSONFor(article, user) {
  return {
    slug: article.slug,
    title: article.title,
    description: article.description,
    body: article.body,
    tagList: article.tagList || [],
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    favorited: article.favorited || false,
    favoritesCount: article.favoritesCount || 0,
    author: article.author || { username: 'anonymous', bio: null, image: null }
  };
}

// 模拟 populate author（简化版）
function populateAuthor(article) {
  if (article.authorId && db.users) {
    const author = db.users.find(u => u.id === article.authorId);
    if (author) {
      article.author = {
        username: author.username,
        bio: author.bio || null,
        image: author.image || null,
        following: false
      };
    }
  }
  return article;
}
// =======================================

// Preload article objects on routes with ':article'
router.param('article', function(req, res, next, slug) {
  // ✅ 内存数据库查询
  const article = db.articles.find(a => a.slug === slug);

  if (!article) {
    return res.sendStatus(404);
  }

  req.article = populateAuthor({ ...article });
  return next();
});

// Preload comment objects（简化：评论直接存在 article 里）
router.param('comment', function(req, res, next, id) {
  const article = db.articles.find(a => a.slug === req.params.article);
  if (!article || !article.comments) {
    return res.sendStatus(404);
  }

  const comment = article.comments.find(c => c.id == id);
  if (!comment) {
    return res.sendStatus(404);
  }

  req.comment = comment;
  return next();
});

// Get articles list
router.get('/', auth.optional, function(req, res, next) {
  let articles = [...db.articles]; // 复制数组避免修改原数据
  let limit = parseInt(req.query.limit) || 20;
  let offset = parseInt(req.query.offset) || 0;

  // 过滤：按标签
  if (req.query.tag) {
    articles = articles.filter(a => a.tagList && a.tagList.includes(req.query.tag));
  }

  // 过滤：按作者
  if (req.query.author) {
    articles = articles.filter(a => a.author && a.author.username === req.query.author);
  }

  // 过滤：按收藏者（简化：跳过）
  if (req.query.favorited) {
    articles = []; // 内存模式暂不支持收藏过滤
  }

  // 分页 + 排序
  articles = articles
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(offset, offset + limit);

  // 格式化返回
  const user = req.payload ? db.users.find(u => u.id === req.payload.id) : null;

  return res.json({
    articles: articles.map(a => toJSONFor(populateAuthor({ ...a }), user)),
    articlesCount: db.articles.length
  });
});

// Get feed (articles from followed users) - 简化版
router.get('/feed', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);
  if (!user) {
    return res.sendStatus(401);
  }

  // 简化：返回所有文章（内存模式暂不支持关注逻辑）
  let articles = [...db.articles]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20);

  return res.json({
    articles: articles.map(a => toJSONFor(populateAuthor({ ...a }), user)),
    articlesCount: articles.length
  });
});

// Create article
router.post('/', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);
  if (!user) {
    return res.sendStatus(401);
  }

  const articleData = req.body.article || {};

  // 生成 slug
  const slug = articleData.title
    ? articleData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now()
    : 'article-' + (db.nextArticleId || 1);

  const newArticle = {
    id: db.nextArticleId++,
    slug: slug,
    title: articleData.title || 'Untitled',
    description: articleData.description || '',
    body: articleData.body || '',
    tagList: articleData.tagList || [],
    createdAt: new Date(),
    updatedAt: new Date(),
    favorited: false,
    favoritesCount: 0,
    authorId: user.id,
    author: {
      username: user.username,
      bio: user.bio || null,
      image: user.image || null,
      following: false
    },
    comments: []
  };

  db.articles.push(newArticle);

  return res.json({ article: toJSONFor(newArticle, user) });
});

// Get single article
router.get('/:article', auth.optional, function(req, res, next) {
  const user = req.payload ? db.users.find(u => u.id === req.payload.id) : null;
  return res.json({ article: toJSONFor(req.article, user) });
});

// Update article
router.put('/:article', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);

  // 权限检查：只有作者能更新
  if (req.article.authorId !== req.payload.id) {
    return res.sendStatus(403);
  }

  const updates = req.body.article || {};

  if (updates.title !== undefined) req.article.title = updates.title;
  if (updates.description !== undefined) req.article.description = updates.description;
  if (updates.body !== undefined) req.article.body = updates.body;
  if (updates.tagList !== undefined) req.article.tagList = updates.tagList;

  req.article.updatedAt = new Date();

  return res.json({ article: toJSONFor(req.article, user) });
});

// Delete article
router.delete('/:article', auth.required, function(req, res, next) {
  // 权限检查
  if (req.article.authorId !== req.payload.id) {
    return res.sendStatus(403);
  }

  // 从数组中删除
  const index = db.articles.findIndex(a => a.slug === req.article.slug);
  if (index !== -1) {
    db.articles.splice(index, 1);
  }

  return res.sendStatus(204);
});

// Favorite article（简化：只记录，不真正收藏）
router.post('/:article/favorite', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);
  if (!user) {
    return res.sendStatus(401);
  }

  req.article.favorited = true;
  req.article.favoritesCount = (req.article.favoritesCount || 0) + 1;

  return res.json({ article: toJSONFor(req.article, user) });
});

// Unfavorite article
router.delete('/:article/favorite', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);
  if (!user) {
    return res.sendStatus(401);
  }

  req.article.favorited = false;
  req.article.favoritesCount = Math.max(0, (req.article.favoritesCount || 1) - 1);

  return res.json({ article: toJSONFor(req.article, user) });
});

// Get article comments
router.get('/:article/comments', auth.optional, function(req, res, next) {
  const user = req.payload ? db.users.find(u => u.id === req.payload.id) : null;

  const comments = (req.article.comments || []).map(c => ({
    id: c.id,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    body: c.body,
    author: c.author || { username: 'anonymous' }
  }));

  return res.json({ comments: comments });
});

// Create comment
router.post('/:article/comments', auth.required, function(req, res, next) {
  const user = db.users.find(u => u.id === req.payload.id);
  if (!user) {
    return res.sendStatus(401);
  }

  const commentData = req.body.comment || {};

  const newComment = {
    id: db.nextCommentId++,
    body: commentData.body || '',
    createdAt: new Date(),
    updatedAt: new Date(),
    author: {
      username: user.username,
      bio: user.bio || null,
      image: user.image || null
    }
  };

  if (!req.article.comments) {
    req.article.comments = [];
  }
  req.article.comments.push(newComment);

  return res.json({ comment: newComment });
});

// Delete comment
router.delete('/:article/comments/:comment', auth.required, function(req, res, next) {
  // 权限检查：只有评论作者能删除
  if (req.comment.author.username !== db.users.find(u => u.id === req.payload.id)?.username) {
    return res.sendStatus(403);
  }

  // 从文章评论数组中删除
  if (req.article.comments) {
    const index = req.article.comments.findIndex(c => c.id === req.comment.id);
    if (index !== -1) {
      req.article.comments.splice(index, 1);
    }
  }

  return res.sendStatus(204);
});

module.exports = router;