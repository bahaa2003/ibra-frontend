// ICO supports PNG image payloads. Build the directory without a legacy image-decoder dependency.
export const pngToIco = (images) => {
  const header=Buffer.alloc(6+16*images.length);header.writeUInt16LE(1,2);header.writeUInt16LE(images.length,4);
  let offset=header.length;
  images.forEach((png,index)=>{
    if (!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('Expected PNG');
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
    if(width<1||width>256||height<1||height>256)throw new Error('ICO dimensions must be 1-256');
    const entry=6+16*index;header[entry]=width===256?0:width;header[entry+1]=height===256?0:height;
    header.writeUInt16LE(1,entry+4);header.writeUInt16LE(32,entry+6);header.writeUInt32LE(png.length,entry+8);header.writeUInt32LE(offset,entry+12);offset+=png.length;
  });
  return Buffer.concat([header,...images]);
};
