const express = require("express");
const multer = require("multer");
const controller = require("../controllers/chapter.controller");

const router = express.Router();

const upload = multer({
  dest: "uploads/",
});

router.post(
  "/upload",
  upload.fields([{ name: "file", maxCount: 1 }, { name: "image", maxCount: 50 }, { name: "audio", maxCount: 1 }]),
  controller.uploadChapter
);

router.get("/:id", controller.getChapterById);

module.exports = router;
