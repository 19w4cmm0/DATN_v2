const express = require('express');
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const fs = require("fs");
const upload = multer({ dest: "uploads/" });

const controller = require('../controllers/novel.controller');

router.get('/:tokenUser', controller.getNovel);
router.get('/getNovelById/:novelId', controller.getNovelById);
router.post('/create/:tokenUser', upload.single("thumbnail"), controller.createNovel);
router.post('/edit/:novelId', upload.single("thumbnail"), controller.editNovel);

module.exports = router;