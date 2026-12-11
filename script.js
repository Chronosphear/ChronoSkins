import { SkinViewer } from "https://cdn.jsdelivr.net/npm/skinview3d@3.2.0/+esm";

const canvas = document.querySelector("#skinCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const colorPicker = document.querySelector("#colorPicker");
const hexColor = document.querySelector("#hexColor");
const fileInput = document.querySelector("#fileInput");
const previewCanvas = document.querySelector("#skinPreview");
const previewFallback = document.querySelector("#previewFallback");

let tool = "brush";
let brushSize = 1;
let zoom = 8;
let showGrid = true;
let isDrawing = false;
let model = "classic";
let fileName = "Untitled.png";
let history = [];
let viewer = null;
let lastPoint = null;

function saveHistory() {
  history.push(ctx.getImageData(0, 0, 64, 64));
  if (history.length > 35) history.shift();
}
function setColor(value) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return;
  colorPicker.value = value;
  hexColor.value = value.toUpperCase();
}
function drawGrid() {
  if (!showGrid) return;
  ctx.save();
  ctx.strokeStyle = "rgba(150,125,190,.28)";
  ctx.lineWidth = 0.035;
  for (let i = 1; i < 64; i++) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(64, i); ctx.stroke();
  }
  ctx.restore();
}
function refreshCanvas() {
  const data = ctx.getImageData(0, 0, 64, 64);
  const copy = document.createElement("canvas");
  copy.width = 64; copy.height = 64;
  copy.getContext("2d").putImageData(data, 0, 0);
  ctx.clearRect(0, 0, 64, 64);
  ctx.drawImage(copy, 0, 0);
  drawGrid();
}
function updatePreview() {
  if (!viewer) return;
  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    viewer.loadSkin(url, { model: model === "slim" ? "slim" : "default" })
      .catch(error => console.warn("Preview could not load this skin:", error))
      .finally(() => setTimeout(() => URL.revokeObjectURL(url), 3000));
  }, "image/png");
}
function setZoom(next) {
  zoom = Math.max(4, Math.min(12, next));
  canvas.style.width = `min(100%, ${zoom * 64}px)`;
  canvas.style.height = "auto";
  document.querySelector("#zoomLabel").textContent = `${zoom}×`;
}
function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(63, Math.floor((event.clientX - rect.left) / rect.width * 64))),
    y: Math.max(0, Math.min(63, Math.floor((event.clientY - rect.top) / rect.height * 64)))
  };
}
function paintAt(point) {
  if (tool === "picker") {
    const pixel = ctx.getImageData(point.x, point.y, 1, 1).data;
    if (pixel[3]) setColor("#" + [...pixel].slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join(""));
    return;
  }
  if (tool === "fill") {
    floodFill(point.x, point.y, tool === "eraser" ? [0,0,0,0] : hexToRgba(colorPicker.value));
    refreshCanvas(); updatePreview(); return;
  }
  const size = brushSize;
  ctx.fillStyle = tool === "eraser" ? "rgba(0,0,0,0)" : colorPicker.value;
  if (tool === "eraser") ctx.clearRect(point.x - Math.floor(size/2), point.y - Math.floor(size/2), size, size);
  else ctx.fillRect(point.x - Math.floor(size/2), point.y - Math.floor(size/2), size, size);
}
function hexToRgba(hex) {
  return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16),255];
}
function floodFill(startX, startY, replacement) {
  const image = ctx.getImageData(0,0,64,64), data = image.data;
  const start = (startY*64+startX)*4;
  const target = [...data.slice(start,start+4)];
  if (target.every((v,i)=>v===replacement[i])) return;
  const matches = (i) => target.every((v,k)=>data[i+k]===v);
  const stack = [[startX,startY]], seen = new Uint8Array(4096);
  while (stack.length) {
    const [x,y] = stack.pop(), p = y*64+x;
    if (x<0||x>63||y<0||y>63||seen[p]) continue;
    const i=p*4; if(!matches(i)) continue;
    seen[p]=1; data.set(replacement,i);
    if(x>0)stack.push([x-1,y]); if(x<63)stack.push([x+1,y]);
    if(y>0)stack.push([x,y-1]); if(y<63)stack.push([x,y+1]);
  }
  ctx.putImageData(image,0,0);
}
function exportSkin() {
  const out = document.createElement("canvas");
  out.width = 64; out.height = 64;
  out.getContext("2d").drawImage(canvas,0,0);
  out.toBlob(blob => {
    if(!blob) return;
    const url=URL.createObjectURL(blob), a=document.createElement("a");
    a.href=url; a.download=fileName.replace(/\.png$/i,"") + ".png";
    a.click(); URL.revokeObjectURL(url);
  },"image/png");
}
function loadImage(file) {
  if (!file || file.type !== "image/png") { alert("Please choose a PNG skin."); return; }
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{
    if(img.width!==64 || (img.height!==64 && img.height!==32)) {
      URL.revokeObjectURL(url); alert("Minecraft skins must be 64×64 or legacy 64×32 PNG files."); return;
    }
    saveHistory();
    ctx.clearRect(0,0,64,64);
    ctx.drawImage(img,0,0,64,img.height);
    fileName=file.name; document.querySelector("#fileLabel").textContent=fileName;
    refreshCanvas(); updatePreview(); URL.revokeObjectURL(url);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);alert("That PNG could not be opened.");};
  img.src=url;
}

canvas.addEventListener("pointerdown", event=>{
  event.preventDefault(); const point=pointFromEvent(event);
  if(tool!=="picker") saveHistory();
  isDrawing=true; lastPoint=point; paintAt(point);
  document.querySelector("#cursorPosition").textContent=`X: ${point.x}  Y: ${point.y}`;
  canvas.setPointerCapture(event.pointerId);
  if(tool==="picker"||tool==="fill") isDrawing=false;
  refreshCanvas(); updatePreview();
});
canvas.addEventListener("pointermove", event=>{
  const point=pointFromEvent(event);
  document.querySelector("#cursorPosition").textContent=`X: ${point.x}  Y: ${point.y}`;
  if(!isDrawing || tool==="fill" || tool==="picker") return;
  if(lastPoint && (point.x!==lastPoint.x||point.y!==lastPoint.y)) {
    const dx=point.x-lastPoint.x,dy=point.y-lastPoint.y,steps=Math.max(Math.abs(dx),Math.abs(dy));
    for(let i=1;i<=steps;i++) paintAt({x:Math.round(lastPoint.x+dx*i/steps),y:Math.round(lastPoint.y+dy*i/steps)});
    lastPoint=point; refreshCanvas(); updatePreview();
  }
});
canvas.addEventListener("pointerup",()=>{isDrawing=false;lastPoint=null;});
canvas.addEventListener("pointercancel",()=>{isDrawing=false;lastPoint=null;});

document.querySelectorAll(".tool").forEach(button=>button.addEventListener("click",()=>{
  tool=button.dataset.tool;
  document.querySelectorAll(".tool").forEach(b=>b.classList.toggle("active",b===button));
}));
colorPicker.addEventListener("input",()=>setColor(colorPicker.value));
hexColor.addEventListener("change",()=>setColor(hexColor.value.trim()));
document.querySelector("#swatches").addEventListener("click",event=>{
  const button=event.target.closest("[data-color]"); if(button)setColor(button.dataset.color);
});
document.querySelector("#brushSize").addEventListener("input",event=>{
  brushSize=Number(event.target.value);document.querySelector("#brushSizeValue").textContent=`${brushSize} px`;
});
document.querySelectorAll("[data-model]").forEach(button=>button.addEventListener("click",()=>{
  model=button.dataset.model;
  document.querySelectorAll("[data-model]").forEach(b=>b.classList.toggle("selected",b===button));
  document.querySelector("#modelLabel").textContent=model==="slim"?"Slim Alex":"Classic Steve";
  updatePreview();
}));
document.querySelector("#importButton").addEventListener("click",()=>fileInput.click());
fileInput.addEventListener("change",()=>{if(fileInput.files[0])loadImage(fileInput.files[0]);fileInput.value="";});
document.querySelector("#downloadButton").addEventListener("click",exportSkin);
document.querySelector("#previewDownload").addEventListener("click",exportSkin);
document.querySelector("#undoButton").addEventListener("click",()=>{
  const previous=history.pop();if(previous){ctx.putImageData(previous,0,0);refreshCanvas();updatePreview();}
});
document.querySelector("#clearButton").addEventListener("click",()=>{
  if(!confirm("Clear the entire 64×64 canvas?"))return;
  saveHistory();ctx.clearRect(0,0,64,64);refreshCanvas();updatePreview();
});
document.querySelector("#gridButton").addEventListener("click",event=>{
  showGrid=!showGrid;event.currentTarget.classList.toggle("selected",showGrid);refreshCanvas();
});
document.querySelector("#zoomIn").addEventListener("click",()=>setZoom(zoom+1));
document.querySelector("#zoomOut").addEventListener("click",()=>setZoom(zoom-1));
document.querySelector("#resetView").addEventListener("click",()=>{
  if(viewer){viewer.camera.position.set(0,0,35);viewer.controls.reset();}
});

function fillRegion(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function createDefaultSteve() {
  // Standard Minecraft 64×64 UV texture coordinates. Transparent overlay areas remain empty.
  const skin="#bd8b62", skinLight="#d6a477", skinDark="#946344";
  const hair="#49301f", hairLight="#62432b";
  const shirt="#2879a8", shirtLight="#3c91bd", shirtDark="#1d587e";
  const pants="#354b9a", pantsLight="#4962b5", pantsDark="#263875", shoes="#493b32";
  // Head: top, bottom, right, front, left, back.
  [[8,0,8,8],[16,0,8,8],[0,8,8,8],[8,8,8,8],[16,8,8,8],[24,8,8,8]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,skin));
  fillRegion(8,0,8,8,hair); fillRegion(0,8,8,8,hair); fillRegion(16,8,8,8,hair); fillRegion(24,8,8,8,hair);
  fillRegion(8,8,8,2,hair);
  fillRegion(9,12,2,2,"#ffffff"); fillRegion(13,12,2,2,"#ffffff");
  fillRegion(10,12,1,2,"#3b6f9c"); fillRegion(14,12,1,2,"#3b6f9c");
  fillRegion(11,15,2,1,"#70452f");
  // Head outer layer: hair cap.
  fillRegion(40,0,8,8,hair); fillRegion(32,8,8,8,hair); fillRegion(40,8,8,2,hair);
  fillRegion(48,8,8,8,hairLight); fillRegion(56,8,8,8,hair);
  // Torso base layer: top, bottom, right, front, left, back.
  [[20,16,8,4],[28,16,8,4],[16,20,4,12],[20,20,8,12],[28,20,4,12],[32,20,8,12]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,shirt));
  fillRegion(20,20,8,3,shirtLight); fillRegion(20,16,8,4,shirtLight);
  fillRegion(16,20,4,12,shirtDark); fillRegion(32,20,8,12,shirtDark);
  // Right arm, classic 4px wide.
  [[44,16,4,4],[48,16,4,4],[40,20,4,12],[44,20,4,12],[48,20,4,12],[52,20,4,12]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,skin));
  fillRegion(44,20,4,5,skinLight); fillRegion(44,25,4,7,shirt); fillRegion(44,16,4,4,skinLight);
  fillRegion(40,25,4,7,shirtDark); fillRegion(48,25,4,7,shirtDark);
  // Left arm.
  [[36,48,4,4],[40,48,4,4],[32,52,4,12],[36,52,4,12],[40,52,4,12],[44,52,4,12]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,skin));
  fillRegion(36,52,4,5,skinLight); fillRegion(36,57,4,7,shirt); fillRegion(36,48,4,4,skinLight);
  fillRegion(32,57,4,7,shirtDark); fillRegion(40,57,4,7,shirtDark);
  // Right leg.
  [[4,16,4,4],[8,16,4,4],[0,20,4,12],[4,20,4,12],[8,20,4,12],[12,20,4,12]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,pants));
  fillRegion(4,20,4,7,pantsLight); fillRegion(4,27,4,5,shoes); fillRegion(0,20,4,12,pantsDark);
  // Left leg.
  [[20,48,4,4],[24,48,4,4],[16,52,4,12],[20,52,4,12],[24,52,4,12],[28,52,4,12]].forEach(([x,y,w,h])=>fillRegion(x,y,w,h,pants));
  fillRegion(20,52,4,7,pantsLight); fillRegion(20,59,4,5,shoes); fillRegion(16,52,4,12,pantsDark);
}

ctx.clearRect(0,0,64,64);
createDefaultSteve();
setZoom(8);refreshCanvas();
try {
  viewer = new SkinViewer({canvas:previewCanvas,width:270,height:330,skin:null});
  viewer.controls.enableRotate=true;
  viewer.controls.enableZoom=true;
  viewer.controls.enablePan=false;
  viewer.camera.position.set(0,0,35);
  previewFallback.style.display="none";
  updatePreview();
} catch(error) {
  console.error("3D preview failed to initialize:",error);
  previewFallback.querySelector("p").textContent="3D preview unavailable — texture editor still works.";
}
window.addEventListener("resize",()=>{if(viewer)viewer.setSize(previewCanvas.clientWidth,previewCanvas.clientHeight);});
