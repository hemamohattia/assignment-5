const express = require("express");
const { Sequelize, DataTypes, Op } = require("sequelize");

const app = express();
app.use(express.json());

const sequelize = new Sequelize('assignment7', 'root', '', {
  host: 'localhost',
  dialect: 'mysql',
});


const User = sequelize.define("User", {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  role: {
    type: DataTypes.STRING,
    defaultValue: "user"
  }
});

const Post = sequelize.define("Post", {
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  content: DataTypes.TEXT,
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
});

const Comment = sequelize.define("Comment", {
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  postId: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
});

User.hasMany(Post, { foreignKey: "userId" });
Post.belongsTo(User, { foreignKey: "userId" });

User.hasMany(Comment, { foreignKey: "userId" });
Post.hasMany(Comment, { foreignKey: "postId" });

Comment.belongsTo(User, { foreignKey: "userId" });
Comment.belongsTo(Post, { foreignKey: "postId" });

app.post("/users/signup", async (req, res) => {
  try {
    const { name, email } = req.body;

    const exists = await User.findOne({ where: { email } });
    if (exists)
      return res.status(400).json({ message: "Email already exists" });

    const user = User.build({ name, email });
    await user.save();

    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put("/users/:id", async (req, res) => {
  await User.upsert(
    { id: req.params.id, ...req.body },
    { validate: false }
  );
  res.json({ message: "User created or updated" });
});

app.get("/users/by-email", async (req, res) => {
  const user = await User.findOne({
    where: { email: req.query.email }
  });
  res.json(user);
});

app.get("/users/:id", async (req, res) => {
  const user = await User.findByPk(req.params.id, {
    attributes: { exclude: ["role"] }
  });
  res.json(user);
});

app.post("/posts", async (req, res) => {
  const post = new Post(req.body);
  await post.save();
  res.status(201).json(post);
});

app.delete("/posts/:postId", async (req, res) => {
  const { userId } = req.body;
  const post = await Post.findByPk(req.params.postId);

  if (!post)
    return res.status(404).json({ message: "Post not found" });

  if (post.userId !== userId)
    return res.status(403).json({ message: "Unauthorized" });

  await post.destroy();
  res.json({ message: "Post deleted" });
});

app.get("/posts/details", async (req, res) => {
  const posts = await Post.findAll({
    attributes: ["id", "title"],
    include: [
      { model: User, attributes: ["id", "name"] },
      { model: Comment, attributes: ["id", "content"] }
    ]
  });
  res.json(posts);
});

app.get("/posts/comment-count", async (req, res) => {
  const posts = await Post.findAll({
    attributes: [
      "id",
      "title",
      [sequelize.fn("COUNT", sequelize.col("Comments.id")), "commentCount"]
    ],
    include: [{ model: Comment, attributes: [] }],
    group: ["Post.id"]
  });
  res.json(posts);
});

app.post("/comments", async (req, res) => {
  const comments = await Comment.bulkCreate(req.body);
  res.status(201).json(comments);
});

app.patch("/comments/:commentId", async (req, res) => {
  const { userId, content } = req.body;
  const comment = await Comment.findByPk(req.params.commentId);

  if (!comment)
    return res.status(404).json({ message: "Comment not found" });

  if (comment.userId !== userId)
    return res.status(403).json({ message: "Unauthorized" });

  comment.content = content;
  await comment.save();
  res.json(comment);
});

app.post("/comments/find-or-create", async (req, res) => {
  const [comment, created] = await Comment.findOrCreate({
    where: req.body
  });
  res.json({ comment, created });
});

app.get("/comments/search", async (req, res) => {
  const result = await Comment.findAndCountAll({
    where: {
      content: { [Op.like]: `%${req.query.word}%` }
    }
  });
  res.json(result);
});

app.get("/comments/newest/:postId", async (req, res) => {
  const comments = await Comment.findAll({
    where: { postId: req.params.postId },
    order: [["createdAt", "DESC"]],
    limit: 3
  });
  res.json(comments);
});

app.get("/comments/details/:id", async (req, res) => {
  const comment = await Comment.findByPk(req.params.id, {
    include: [User, Post]
  });
  res.json(comment);
});

sequelize
  .sync()
  .then(() => {
    app.listen(3000, () => {
      console.log("Server running on http://localhost:3000");
    });
  })
  .catch(err => {
    console.error("Database connection failed:", err.message);
  });
