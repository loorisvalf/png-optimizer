var zipwriter = {
  "table": null,
  "crc": function (bytes) {
    if (!zipwriter.table) {
      zipwriter.table = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let j = 0; j < 8; j++) {
          c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        zipwriter.table[i] = c;
      }
    }
    /*  */
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = zipwriter.table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  },
  "create": async function (files, callback) {
    const encoder = new TextEncoder();
    const chunks = [];
    const central = [];
    const used = {};
    const now = new Date();
    const dtime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
    const ddate = (((now.getFullYear() - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0xF) << 5) | (now.getDate() & 0x1F);
    let offset = 0;
    /*  */
    for (let i = 0; i < files.length; i++) {
      let name = files[i].name;
      if (used[name]) {
        used[name] += 1;
        name = name.replace(/(\.[a-z0-9]+)$/i, "-" + used[name] + "$1");
      } else {
        used[name] = 1;
      }
      /*  */
      const data = new Uint8Array(await files[i].blob.arrayBuffer());
      const namebytes = encoder.encode(name);
      const crc = zipwriter.crc(data);
      /*  */
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true);
      local.setUint16(10, dtime, true);
      local.setUint16(12, ddate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, namebytes.length, true);
      local.setUint16(28, 0, true);
      /*  */
      chunks.push(new Uint8Array(local.buffer), namebytes, data);
      /*  */
      const dir = new DataView(new ArrayBuffer(46));
      dir.setUint32(0, 0x02014b50, true);
      dir.setUint16(4, 20, true);
      dir.setUint16(6, 20, true);
      dir.setUint16(8, 0x0800, true);
      dir.setUint16(12, dtime, true);
      dir.setUint16(14, ddate, true);
      dir.setUint32(16, crc, true);
      dir.setUint32(20, data.length, true);
      dir.setUint32(24, data.length, true);
      dir.setUint16(28, namebytes.length, true);
      dir.setUint32(42, offset, true);
      /*  */
      central.push(new Uint8Array(dir.buffer), namebytes);
      offset += 30 + namebytes.length + data.length;
    }
    /*  */
    let centralsize = 0;
    for (let i = 0; i < central.length; i++) {
      centralsize += central[i].length;
    }
    /*  */
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(8, files.length, true);
    eocd.setUint16(10, files.length, true);
    eocd.setUint32(12, centralsize, true);
    eocd.setUint32(16, offset, true);
    /*  */
    const parts = [];
    for (let i = 0; i < chunks.length; i++) parts.push(chunks[i]);
    for (let i = 0; i < central.length; i++) parts.push(central[i]);
    parts.push(new Uint8Array(eocd.buffer));
    /*  */
    callback(new Blob(parts, {"type": "application/zip"}));
  }
};
