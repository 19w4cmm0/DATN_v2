// const ffmpeg = require("fluent-ffmpeg");
// const path = require("path");
// const fs = require("fs");

// function checkFileExists(filePath, label) {
//   if (!fs.existsSync(filePath)) {
//     throw new Error(`${label} KHÔNG tồn tại: ${filePath}`);
//   }
//   const stats = fs.statSync(filePath);
//   if (stats.size === 0) {
//     throw new Error(`${label} tồn tại nhưng RỖNG: ${filePath}`);
//   }
//   console.log(`${label} OK: ${filePath}, size: ${stats.size} bytes`);
// }

// async function generateVideo(audioPath, imagePaths) {
//   return new Promise((resolve, reject) => {
//     try {
//       // Kiểm tra audio
//       checkFileExists(audioPath, "Audio");

//       // Kiểm tra images
//       if (!imagePaths || imagePaths.length === 0) {
//         return reject(new Error("No images provided"));
//       }
//       imagePaths.forEach((img, idx) => checkFileExists(img, `Image ${idx + 1}`));

//       const outputDir = path.join(__dirname, "../uploads");
//       if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

//       const outputVideo = path.join(outputDir, `${Date.now()}_video.mp4`);
//       const firstImage = imagePaths[0]; // dùng ảnh đầu tiên hoặc làm slideshow

//       ffmpeg()
//         .addInput(firstImage)
//         .loop() // lặp ảnh cho tới khi hết audio
//         .addInput(audioPath)
//         .outputOptions([
//           "-c:v libx264",
//           "-tune stillimage",
//           "-c:a aac",
//           "-b:a 192k",
//           "-shortest", // cắt video bằng độ dài audio
//           "-pix_fmt yuv420p"
//         ])
//         .save(outputVideo)
//         .on("end", () => {
//           console.log("Tạo video thành công:", outputVideo);
//           resolve(outputVideo);
//         })
//         .on("error", (err) => {
//           console.error("Lỗi ffmpeg:", err);
//           reject(err);
//         });
//     } catch (err) {
//       return reject(err);
//     }
//   });
// }

// module.exports = { generateVideo };
// const ffmpeg = require("fluent-ffmpeg");
// const ffmpegStatic = require("ffmpeg-static");
// const ffprobeStatic = require("ffprobe-static");
// const path = require("path");
// const fs = require("fs");

// // Cấu hình đường dẫn ffmpeg và ffprobe
// ffmpeg.setFfmpegPath(ffmpegStatic);
// ffmpeg.setFfprobePath(ffprobeStatic.path);

// function checkFileExists(filePath, label) {
//   if (!fs.existsSync(filePath)) {
//     throw new Error(`${label} KHÔNG tồn tại: ${filePath}`);
//   }
//   const stats = fs.statSync(filePath);
//   if (stats.size === 0) {
//     throw new Error(`${label} tồn tại nhưng RỖNG: ${filePath}`);
//   }
//   console.log(`${label} OK: ${filePath}, size: ${stats.size} bytes`);
// }

// async function getAudioDuration(audioPath) {
//   return new Promise((resolve, reject) => {
//     ffmpeg.ffprobe(audioPath, (err, metadata) => {
//       if (err) {
//         console.error("Lỗi khi đọc metadata audio:", err);
//         return reject(err);
//       }
//       const duration = metadata.format.duration;
//       console.log(`Độ dài audio: ${duration} giây`);
//       resolve(duration);
//     });
//   });
// }

// async function generateVideo(audioPath, imagePaths) {
//   return new Promise(async (resolve, reject) => {
//     try {
//       // Kiểm tra audio
//       checkFileExists(audioPath, "Audio");

//       // Kiểm tra images
//       if (!imagePaths || imagePaths.length === 0) {
//         return reject(new Error("No images provided"));
//       }
//       imagePaths.forEach((img, idx) => checkFileExists(img, `Image ${idx + 1}`));

//       const outputDir = path.join(__dirname, "../uploads");
//       if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

//       const outputVideo = path.join(outputDir, `${Date.now()}_video.mp4`);

//       // Nếu chỉ có 1 ảnh (thumbnail) -> dùng như cũ
//       if (imagePaths.length === 1) {
//         const firstImage = imagePaths[0];
        
//         ffmpeg()
//           .addInput(firstImage)
//           .loop()
//           .addInput(audioPath)
//           .outputOptions([
//             "-c:v libx264",
//             "-tune stillimage",
//             "-c:a aac",
//             "-b:a 192k",
//             "-shortest",
//             "-pix_fmt yuv420p"
//           ])
//           .save(outputVideo)
//           .on("end", () => {
//             console.log("Tạo video thành công (1 ảnh):", outputVideo);
//             resolve(outputVideo);
//           })
//           .on("error", (err) => {
//             console.error("Lỗi ffmpeg:", err);
//             reject(err);
//           });
//       } else {
//         // Nếu có nhiều ảnh -> tạo slideshow bằng filter complex
//         console.log(`Tạo slideshow với ${imagePaths.length} ảnh`);
        
//         // Lấy độ dài audio
//         const audioDuration = await getAudioDuration(audioPath);
//         console.log(`Độ dài audio: ${audioDuration}s`);
        
//         // Tính thời gian mỗi ảnh hiển thị
//         const durationPerImage = audioDuration / imagePaths.length;
//         console.log(`Mỗi ảnh hiển thị: ${durationPerImage}s (${imagePaths.length} ảnh)`);
        
//         // Tạo filter complex để xử lý từng ảnh
//         const filterParts = [];
        
//         // Scale và loop mỗi ảnh theo thời gian tính toán
//         imagePaths.forEach((imgPath, i) => {
//           filterParts.push(
//             `[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,` +
//             `pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,` +
//             `loop=loop=-1:size=1:start=0,trim=duration=${durationPerImage},setpts=PTS-STARTPTS[v${i}]`
//           );
//         });
        
//         // Concat tất cả video clips
//         const concatInput = imagePaths.map((_, i) => `[v${i}]`).join('');
//         filterParts.push(`${concatInput}concat=n=${imagePaths.length}:v=1:a=0[outv]`);
        
//         const filterComplex = filterParts.join(';');
        
//         console.log("Filter complex:", filterComplex);
        
//         // Tạo ffmpeg command
//         const cmd = ffmpeg();
        
//         // Add tất cả ảnh làm input
//         imagePaths.forEach(img => {
//           cmd.input(img).inputOptions(['-loop', '1']);
//         });
        
//         // Add audio
//         cmd.input(audioPath);
        
//         // Apply filter và output
//         cmd.complexFilter(filterComplex)
//           .outputOptions([
//             "-map", "[outv]",
//             "-map", `${imagePaths.length}:a`,
//             "-c:v", "libx264",
//             "-c:a", "aac",
//             "-b:a", "192k",
//             "-pix_fmt", "yuv420p",
//             "-shortest"
//           ])
//           .save(outputVideo)
//           .on("end", () => {
//             console.log("Tạo video slideshow thành công:", outputVideo);
//             resolve(outputVideo);
//           })
//           .on("error", (err) => {
//             console.error("Lỗi ffmpeg:", err);
//             reject(err);
//           });
//       }
//     } catch (err) {
//       return reject(err);
//     }
//   });
// }

// module.exports = { generateVideo };
const ffmpeg = require("fluent-ffmpeg");
const ffmpegStatic = require("ffmpeg-static");
const ffprobeStatic = require("ffprobe-static");
const path = require("path");
const fs = require("fs");

ffmpeg.setFfmpegPath(ffmpegStatic);
ffmpeg.setFfprobePath(ffprobeStatic.path);

function checkFileExists(filePath, label) {
  if (!fs.existsSync(filePath)) throw new Error(`${label} KHÔNG tồn tại: ${filePath}`);
  const stats = fs.statSync(filePath);
  if (stats.size === 0) throw new Error(`${label} tồn tại nhưng RỖNG: ${filePath}`);
  console.log(`${label} OK: ${filePath}, size: ${stats.size} bytes`);
}

async function getAudioDuration(audioPath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(audioPath, (err, metadata) => {
      if (err) return reject(err);
      resolve(metadata.format.duration);
    });
  });
}

async function generateVideo(audioPath, imagePaths) {
  return new Promise(async (resolve, reject) => {
    try {
      checkFileExists(audioPath, "Audio");
      if (!imagePaths || imagePaths.length === 0)
        return reject(new Error("No images provided"));
      imagePaths.forEach((img, idx) => checkFileExists(img, `Image ${idx + 1}`));

      const outputDir = path.join(__dirname, "../uploads");
      if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

      const outputVideo = path.join(outputDir, `${Date.now()}_video.mp4`);
      const firstImage = imagePaths[0]; // ảnh đầu tiên = thumbnail YouTube

      if (imagePaths.length === 1) {
        // chỉ 1 ảnh => dùng làm thumbnail luôn
        ffmpeg()
          .addInput(firstImage)
          .loop()
          .addInput(audioPath)
          .outputOptions([
            "-c:v libx264",
            "-tune stillimage",
            "-c:a aac",
            "-b:a 192k",
            "-shortest",
            "-pix_fmt yuv420p"
          ])
          .save(outputVideo)
          .on("end", () => {
            console.log("✅ Video (1 ảnh) hoàn tất, thumbnail YouTube =", firstImage);
            resolve(outputVideo);
          })
          .on("error", reject);
      } else {
        // slideshow nhiều ảnh
        const audioDuration = await getAudioDuration(audioPath);
        const durationPerImage = audioDuration / imagePaths.length;

        const filterParts = imagePaths.map(
          (img, i) =>
            `[${i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,loop=loop=-1:size=1:start=0,trim=duration=${durationPerImage},setpts=PTS-STARTPTS[v${i}]`
        );

        const concatInput = imagePaths.map((_, i) => `[v${i}]`).join("");
        filterParts.push(`${concatInput}concat=n=${imagePaths.length}:v=1:a=0[outv]`);

        const cmd = ffmpeg();
        imagePaths.forEach(img => cmd.input(img).inputOptions(["-loop", "1"]));
        cmd.input(audioPath);

        cmd
          .complexFilter(filterParts.join(";"))
          .outputOptions([
            "-map", "[outv]",
            "-map", `${imagePaths.length}:a`,
            "-c:v", "libx264",
            "-c:a", "aac",
            "-b:a", "192k",
            "-pix_fmt", "yuv420p",
            "-shortest"
          ])
          .save(outputVideo)
          .on("end", () => {
            console.log("✅ Slideshow hoàn tất, thumbnail YouTube =", firstImage);
            resolve(outputVideo);
          })
          .on("error", reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateVideo };
