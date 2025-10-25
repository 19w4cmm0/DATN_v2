const fs = require("fs");
const Chapter = require("../models/chapter.model");
const path = require("path");
const { translateContent } = require("../services/translate");
const { createSynthesis } = require("../services/tts");
const { generateVideo } = require("../services/video"); // import hàm generateVideo
const { splitText } = require("../utils/splitText");
const Novel = require("../models/novel.model");


exports.uploadChapter = async (req, res) => {
  try {
    let text = req.body.text;
    console.log("Received text:", text);
    console.log("Thumbnail:", req.files["image"]);
    if (req.files["file"]) {
      text = fs.readFileSync(req.files["file"][0].path, "utf-8");
    }
    if (!text && !req.files["audio"]) throw new Error("Không có nội dung để xử lý");

    const chapter = new Chapter({ 
      text, 
      videoTitle: req.body.videoTitle, 
      episodeNumber: req.body.episodeNumber, 
      description: req.body.description, 
      novelId: req.body.novelId,
      status: "pending" 
    });
    await chapter.save();

    // Nếu có audio upload sẵn
    if (req.files["audio"]) {
      const audioPath = req.files["audio"][0].path;
      chapter.audioPath = audioPath;

      if (req.files["image"]) {
        const imagePaths = req.files["image"].map(f => f.path);
        chapter.imagePaths = imagePaths;
        console.log("imagePaths", imagePaths);
        console.log("audioPath", audioPath);
        const videoPath = await generateVideo(audioPath, imagePaths);
        chapter.videoPath = videoPath;
        chapter.previewUrl = `/uploads/${path.basename(videoPath)}`;
        chapter.status = "ready_video";
      } else {
        chapter.status = "ready_audio";

      }

      await chapter.save();
    } else {
      // Nếu không có audio thì dịch + TTS
      const translatedText = await translateContent(chapter._id);
      chapter.translatedText = translatedText;
      await chapter.save();

      if (!req.files["image"]) throw new Error("Cần upload một ảnh đại diện");
      const imagePath = req.files["image"][0].path;
      chapter.imagePaths = [imagePath];
      await chapter.save();

      // Chia text thành nhiều đoạn
      const parts = splitText(translatedText);
      chapter.vbeeTaskIds = [];
      chapter.receivedAudios = [];
      chapter.status = "waiting_tts";
      await chapter.save();

      // Gọi createSynthesis cho từng đoạn
      for (const part of parts) {
        const requestId = await createSynthesis(chapter._id, part);
        chapter.vbeeTaskIds.push(requestId);
        await chapter.save();
      }

      
    }
    await Novel.findByIdAndUpdate(chapter.novelId, { $inc: { chapter: 1 } }, {
      new: true,
    });
    res.json({ message: "Nội dung đã được xử lý", chapterId: chapter._id });

  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message });
  }
};

// exports.uploadChapter = async (req, res) => {
//   try {
//     let text = req.body.text;
//     if (req.files["file"]) {
//       text = fs.readFileSync(req.files["file"][0].path, "utf-8");
//     }
//     if (!text && !req.files["audio"]) throw new Error("Không có nội dung để xử lý");

//     const chapter = new Chapter({ text, status: "pending" });
//     await chapter.save();
    
//     // Nếu có audio thì dùng luôn
//     if (req.files["audio"]) {
//       const audioPath = req.files["audio"][0].path;
//       chapter.audioPath = audioPath;

//       // Nếu có ảnh thì tạo video
//       if (req.files["image"]) {
//         const imagePaths = req.files["image"].map(f => f.path);
//         chapter.imagePaths = imagePaths;

//         const videoPath = await generateVideo(audioPath, imagePaths);
//         chapter.videoPath = videoPath;
//         chapter.previewUrl = `/uploads/${path.basename(videoPath)}`;
//         chapter.status = "ready_video";  // trạng thái mới
//       } else {
//         chapter.status = "ready_audio";
//       }

//       await chapter.save();
//     } else {
//       // Nếu không có audio thì phải dịch + TTS
//       const translatedText = await translateContent(chapter._id);
//       chapter.translatedText = translatedText;
//       await chapter.save();

//       if (!req.files["image"]) throw new Error("Cần upload một ảnh đại diện");
//       const imagePath = req.files["image"][0].path;
//       chapter.imagePaths = [imagePath];
//       await chapter.save();

//       const vbeeTaskId = await createSynthesis(chapter._id);
//       chapter.vbeeTaskId = vbeeTaskId;
//       chapter.status = "waiting_tts";
//       await chapter.save();
//     }

//     res.json({ message: "Nội dung đã được xử lý", chapterId: chapter._id });
//     chapter.status = "ready_video";
//   } catch (err) {
//     console.error("Upload error:", err);
//     res.status(500).json({ error: err.message });
//   }
// };


exports.getChapterById = async (req, res) => {
  try {
    const chapter = await Chapter.findById(req.params.id);
    if (!chapter) return res.status(404).json({ error: "Not found" });
    res.json(chapter);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
