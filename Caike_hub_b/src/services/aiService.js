const AppError = require("../utils/AppError");
const path = require("path");

function buildMockImageDataUrl(promptText) {
  const safeText = (promptText || "Mock AI design").slice(0, 120);
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="768" height="480" viewBox="0 0 768 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fdf2f8"/>
      <stop offset="100%" stop-color="#e0f2fe"/>
    </linearGradient>
    <radialGradient id="cakeBase" cx="30%" cy="20%" r="80%">
      <stop offset="0%" stop-color="#fbd5e1"/>
      <stop offset="55%" stop-color="#f7a8c6"/>
      <stop offset="100%" stop-color="#e879a7"/>
    </linearGradient>
    <radialGradient id="frosting" cx="20%" cy="10%" r="90%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="60%" stop-color="#ffe4e6"/>
      <stop offset="100%" stop-color="#fda4af"/>
    </radialGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#94a3b8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#94a3b8" stop-opacity="0"/>
    </linearGradient>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#0f172a" flood-opacity="0.2"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncA type="table" tableValues="0 0.08"/>
      </feComponentTransfer>
      <feBlend mode="soft-light" in2="SourceGraphic"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect x="28" y="28" width="712" height="424" rx="24" fill="#ffffff" stroke="#f1f5f9" stroke-width="2" filter="url(#grain)"/>

  <!-- Cake plate -->
  <ellipse cx="384" cy="388" rx="190" ry="30" fill="url(#shadow)"/>
  <ellipse cx="384" cy="380" rx="180" ry="26" fill="#e2e8f0"/>
  <ellipse cx="384" cy="375" rx="150" ry="18" fill="#f8fafc"/>

  <!-- Cake body -->
  <g filter="url(#softShadow)">
    <rect x="236" y="198" width="296" height="158" rx="28" fill="url(#cakeBase)"/>
    <rect x="264" y="168" width="240" height="52" rx="20" fill="#fbcfe8" stroke="#f9a8d4" stroke-width="1.5"/>
  </g>

  <!-- Frosting drip -->
  <path d="M268 210 Q300 232 332 210 Q360 248 392 210 Q420 242 452 210 Q476 236 500 210 L500 224 Q470 248 452 232 Q420 258 392 232 Q360 252 332 232 Q300 250 268 232 Z" fill="url(#frosting)"/>

  <!-- Berries -->
  <circle cx="308" cy="168" r="10" fill="#ef4444"/>
  <circle cx="328" cy="158" r="9" fill="#f97316"/>
  <circle cx="348" cy="170" r="8" fill="#ef4444"/>
  <circle cx="420" cy="166" r="10" fill="#ef4444"/>
  <circle cx="440" cy="156" r="9" fill="#f97316"/>
  <circle cx="460" cy="170" r="8" fill="#ef4444"/>

  <!-- Choco chips -->
  <circle cx="290" cy="260" r="4" fill="#7c2d12"/>
  <circle cx="340" cy="290" r="4" fill="#7c2d12"/>
  <circle cx="420" cy="270" r="4" fill="#7c2d12"/>
  <circle cx="470" cy="300" r="4" fill="#7c2d12"/>

  <!-- Prompt caption -->
  <text x="60" y="430" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="#475569">Prompt: ${safeText}</text>
</svg>
  `;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function generateCakeDesign({ prompt, imageBuffer, fileName }) {
  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
  const serviceUrl = process.env.AI_SERVICE_URL;
  const serviceKey = process.env.AI_SERVICE_KEY;
  const model = process.env.AI_IMAGE_MODEL || "gpt-image-1.5";

  if (!serviceUrl || (provider === "openai" && !serviceKey)) {
    return {
      generatedDesign: `AI mock design generated for prompt: ${prompt || "uploaded image"}`,
      metadata: {
        provider: "mock",
        fileName: fileName || "",
        imageDataUrl: buildMockImageDataUrl(prompt || "uploaded image"),
      },
    };
  }

  if (provider === "sdwebui") {
    const baseUrl = serviceUrl.replace(/\/+$/, "");
    const endpoint = imageBuffer ? "/sdapi/v1/img2img" : "/sdapi/v1/txt2img";
    const payload = imageBuffer
      ? {
          prompt: prompt || "",
          init_images: [imageBuffer.toString("base64")],
          steps: Number.parseInt(process.env.AI_SD_STEPS || "25", 10),
          cfg_scale: Number.parseFloat(process.env.AI_SD_CFG || "7"),
          width: Number.parseInt(process.env.AI_SD_WIDTH || "512", 10),
          height: Number.parseInt(process.env.AI_SD_HEIGHT || "512", 10),
        }
      : {
          prompt: prompt || "",
          steps: Number.parseInt(process.env.AI_SD_STEPS || "25", 10),
          cfg_scale: Number.parseFloat(process.env.AI_SD_CFG || "7"),
          width: Number.parseInt(process.env.AI_SD_WIDTH || "512", 10),
          height: Number.parseInt(process.env.AI_SD_HEIGHT || "512", 10),
        };

    let response;
    try {
      response = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return {
        generatedDesign: `AI mock design generated for prompt: ${prompt || "uploaded image"}`,
        metadata: {
          provider: "mock",
          fileName: fileName || "",
          imageDataUrl: buildMockImageDataUrl(prompt || "uploaded image"),
        },
      };
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new AppError(
        `Failed to generate cake design from AI service (${response.status}). ${errorText || response.statusText}`,
        502
      );
    }

    const data = await response.json();
    const b64 = Array.isArray(data.images) ? data.images[0] : "";
    const imageDataUrl = b64 ? `data:image/png;base64,${b64}` : "";

    return {
      generatedDesign: prompt || "AI image generated.",
      metadata: {
        provider: "sdwebui",
        imageDataUrl,
      },
    };
  }

  if (provider === "stabilityai") {
    const baseUrl = serviceUrl.replace(/\/+$/, "");
    const engineId = model || "stable-diffusion-xl-1024-v1-0";
    const textToImageUrl = `${baseUrl}/v1/generation/${engineId}/text-to-image`;
    const imageToImageUrl = `${baseUrl}/v1/generation/${engineId}/image-to-image`;
    const sdxlAllowedSizes = new Set([
      "1024x1024",
      "1152x896",
      "1216x832",
      "1344x768",
      "1536x640",
      "640x1536",
      "768x1344",
      "832x1216",
      "896x1152",
    ]);

    let response;

    if (imageBuffer) {
      const extension = path.extname(fileName || "").toLowerCase();
      const mimeMap = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
      };
      const mimeType = mimeMap[extension] || "image/png";
      const formData = new FormData();
      formData.append("init_image", new Blob([imageBuffer], { type: mimeType }), fileName || "upload.png");
      formData.append("init_image_mode", "IMAGE_STRENGTH");
      formData.append("text_prompts[0][text]", prompt || "");
      formData.append("text_prompts[0][weight]", "1");
      formData.append("cfg_scale", String(Number.parseFloat(process.env.AI_SD_CFG || "7")));
      formData.append("steps", String(Number.parseInt(process.env.AI_SD_STEPS || "25", 10)));

      if (process.env.AI_SD_IMAGE_STRENGTH) {
        formData.append("image_strength", String(Number.parseFloat(process.env.AI_SD_IMAGE_STRENGTH)));
      }

      response = await fetch(imageToImageUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: formData,
      });
    } else {
      let width = Number.parseInt(process.env.AI_SD_WIDTH || "512", 10);
      let height = Number.parseInt(process.env.AI_SD_HEIGHT || "512", 10);
      const sizeKey = `${width}x${height}`;
      if (engineId.startsWith("stable-diffusion-xl-") && !sdxlAllowedSizes.has(sizeKey)) {
        width = 1024;
        height = 1024;
      }

      const payload = {
        text_prompts: [
          {
            text: prompt || "",
            weight: 1,
          },
        ],
        cfg_scale: Number.parseFloat(process.env.AI_SD_CFG || "7"),
        steps: Number.parseInt(process.env.AI_SD_STEPS || "25", 10),
        width,
        height,
        samples: 1,
      };

      response = await fetch(textToImageUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify(payload),
      });
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new AppError(
        `Failed to generate cake design from AI service (${response.status}). ${errorText || response.statusText}`,
        502
      );
    }

    const data = await response.json();
    const artifacts = Array.isArray(data?.artifacts) ? data.artifacts : [];
    let firstArtifact = null;
    if (Array.isArray(artifacts[0])) {
      firstArtifact = artifacts[0].find((item) => item?.base64) || artifacts[0][0];
    } else {
      firstArtifact = artifacts.find((item) => item?.base64) || artifacts[0];
    }

    const b64 = firstArtifact?.base64 || "";
    const imageDataUrl = b64 ? `data:image/png;base64,${b64}` : "";

    return {
      generatedDesign: prompt || "AI image generated.",
      metadata: {
        provider: "stabilityai",
        imageDataUrl,
        finishReason: firstArtifact?.finishReason,
        seed: firstArtifact?.seed,
      },
    };
  }

  const baseUrl = serviceUrl.replace(/\/+$/, "");
  let generateUrl = `${baseUrl}/images/generations`;
  let editUrl = `${baseUrl}/images/edits`;

  if (baseUrl.includes("/images/generations")) {
    generateUrl = baseUrl;
    editUrl = baseUrl.replace(/\/images\/generations\/?$/, "/images/edits");
  } else if (baseUrl.includes("/images/edits")) {
    editUrl = baseUrl;
    generateUrl = baseUrl.replace(/\/images\/edits\/?$/, "/images/generations");
  }

  const payload = {
    model,
    prompt: prompt || "",
  };

  let response;

  if (imageBuffer) {
    const extension = path.extname(fileName || "").toLowerCase();
    const mimeMap = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
    };
    const mimeType = mimeMap[extension] || "image/png";
    const formData = new FormData();
    formData.append("model", model);
    formData.append("prompt", prompt || "");
    formData.append("image[]", new Blob([imageBuffer], { type: mimeType }), fileName || "upload.png");

    response = await fetch(editUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
      },
      body: formData,
    });
  } else {
    response = await fetch(generateUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(payload),
    });
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new AppError(
      `Failed to generate cake design from AI service (${response.status}). ${errorText || response.statusText}`,
      502
    );
  }

  const data = await response.json();
  const result = Array.isArray(data.data) ? data.data[0] : null;
  const b64 = result?.b64_json || "";
  const imageDataUrl = b64 ? `data:image/png;base64,${b64}` : result?.url || "";

  return {
    generatedDesign: result?.revised_prompt || prompt || "AI image generated.",
    metadata: {
      provider: "openai",
      imageDataUrl,
      revisedPrompt: result?.revised_prompt,
    },
  };
}

module.exports = { generateCakeDesign };
