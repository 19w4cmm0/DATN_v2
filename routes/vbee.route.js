const express = require("express");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const Content = require("../models/chapter.model");
const { generateVideo } = require("../services/video");

const router = express.Router();

// Đảm bảo thư mục uploads tồn tại
const uploadsDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

router.post("/callback", async (req, res) => {
  try {
    console.log("Vbee callback:", req.body);
    const { request_id, audio_link, status } = req.body;

    // Tìm nội dung theo task ID
    const content = await Content.findOne({ vbeeTaskId: request_id });
    if (!content) throw new Error("Không tìm thấy content");

    // So sánh status không phân biệt hoa thường
    if (String(status).toLowerCase() === "success" && audio_link) {
      const audioFile = path.join(uploadsDir, `${request_id}.mp3`);

      // Tải file audio về
      const response = await axios.get(audio_link, { responseType: "stream" });
      const writer = fs.createWriteStream(audioFile);
      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
      });

      // Cập nhật audio path
      content.audioPath = audioFile;

      // Gọi tự động build video
      const videoPath = await generateVideo(content.audioPath, content.imagePaths);
      content.videoPath = videoPath;
      content.previewUrl = `/uploads/${path.basename(videoPath)}`;
      content.status = "preview";

      await content.save();
      return res.json({ message: "Callback processed, video built" });
    } else {
      content.status = "error";
      content.error = "TTS thất bại hoặc không có audio_link";
      await content.save();
      return res.json({ message: "Callback processed with error status" });
    }
  } catch (err) {
    console.error("Callback error:", err);
    res.status(500).json({ error: err.message });
  }
});
// router.post("/callback", async (req, res) => {
//   try {
//     console.log("📩 Vbee callback:", req.body);
//     const { request_id, audio_link, status } = req.body;

//     // Tìm content theo mảng vbeeTaskIds
//     const content = await Content.findOne({ vbeeTaskIds: request_id });
//     if (!content) throw new Error("Không tìm thấy content");

//     // Nếu thành công
//     if (String(status).toLowerCase() === "success" && audio_link) {
//       const audioFile = path.join(uploadsDir, `${request_id}.mp3`);

//       // Tải file audio
//       const response = await axios.get(audio_link, { responseType: "stream" });
//       const writer = fs.createWriteStream(audioFile);
//       response.data.pipe(writer);
//       await new Promise((resolve, reject) => {
//         writer.on("finish", resolve);
//         writer.on("error", reject);
//       });

//       // Lưu vào mảng receivedAudios
//       if (!content.receivedAudios) content.receivedAudios = [];
//       content.receivedAudios.push(audioFile);

//       // Nếu đã đủ tất cả file thì ghép lại
//       if (content.receivedAudios.length === content.vbeeTaskIds.length) {
//         const { mergeAudios } = require("../services/audioMerge");
//         const finalAudioPath = path.join(
//           uploadsDir,
//           `${content._id}_final.mp3`
//         );

//         await mergeAudios(content.receivedAudios, finalAudioPath);
//         content.audioPath = finalAudioPath;

//         // Nếu có image thì build video
//         if (content.imagePaths?.length) {
//           const videoPath = await generateVideo(finalAudioPath, content.imagePaths);
//           content.videoPath = videoPath;
//           content.previewUrl = `/uploads/${path.basename(videoPath)}`;
//           content.status = "preview";
//         } else {
//           content.status = "ready_audio";
//         }

//         await content.save();
//         console.log("✅ Hoàn tất ghép audio:", finalAudioPath);
//       } else {
//         content.status = "waiting_parts";
//         await content.save();
//         console.log(
//           `⏳ Đã nhận ${content.receivedAudios.length}/${content.vbeeTaskIds.length} file`
//         );
//       }

//       return res.json({ message: "Callback processed" });
//     } else {
//       content.status = "error";
//       content.error = "TTS thất bại hoặc không có audio_link";
//       await content.save();
//       return res.json({ message: "Callback processed with error" });
//     }
//   } catch (err) {
//     console.error("❌ Callback error:", err);
//     res.status(500).json({ error: err.message });
//   }
// });


module.exports = router;
