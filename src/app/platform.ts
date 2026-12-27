export const androidBuild = import.meta.env.MODE === 'android'
export const productName = androidBuild ? 'Power PDF & Image Editor' : 'ByteTrim'
export const exportPrefix = androidBuild ? 'powerpdf' : 'bytetrim'

const mib = 1024 ** 2

export const imageLimits = {
  side: androidBuild ? 6144 : 8192,
  pixels: androidBuild ? 16_000_000 : 32_000_000,
  fileMiB: androidBuild ? 25 : 50,
}

export const batchLimits = {
  files: androidBuild ? 15 : 30,
  inputBytes: (androidBuild ? 80 : 200) * mib,
  outputBytes: (androidBuild ? 64 : 150) * mib,
  concurrency: androidBuild ? 1 : 2,
}

export const pdfLimits = {
  files: androidBuild ? 12 : 20,
  fileBytes: (androidBuild ? 25 : 50) * mib,
  inputBytes: (androidBuild ? 50 : 100) * mib,
  pages: androidBuild ? 150 : 300,
  outputBytes: (androidBuild ? 64 : 100) * mib,
  imagePixels: androidBuild ? 32_000_000 : 64_000_000,
}
