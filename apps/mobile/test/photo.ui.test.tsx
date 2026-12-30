import { Image } from "react-native";
import {
  browsePlate,
  capture,
  discardPhotos,
} from "../src/platform/camera/photo";
import { ImageManipulator } from "expo-image-manipulator";
import { File } from "expo-file-system";
import type { CameraView } from "expo-camera";
jest.mock("expo-file-system", () => {
  const entries: unknown[] = [];
  class File {
    static pickFileAsync = jest.fn();
    exists = true;
    name: string;
    constructor(path: string) {
      this.name = path;
      entries.push(this);
    }
    delete() {
      this.exists = false;
    }
    bytes() {
      return Uint8Array.from([255, 216, 255, 217]);
    }
  }
  return {
    Paths: { cache: "cache" },
    File,
    Directory: class {
      exists = true;
      list() {
        return entries;
      }
    },
  };
});
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: "jpeg" },
}));
test("startup removes orphaned camera outputs and leaves unrelated cache files alone", () => {
  const jpeg = new File("orphan.jpg"),
    other = new File("other.txt");
  discardPhotos();
  expect(jpeg.exists).toBe(false);
  expect(other.exists).toBe(true);
});
test("an invalid re-encode deletes the temporary file and releases native handles", async () => {
  const release = jest.fn();
  const camera = {
    takePictureAsync: async () => ({ width: 3200, height: 2400, release }),
  } as unknown as CameraView;
  const ctx = {
    release,
    crop: jest.fn(),
    resize: jest.fn(),
    renderAsync: async () => ({
      release,
      saveAsync: async () => ({ uri: "output.jpg" }),
    }),
  };
  (ImageManipulator.manipulate as jest.Mock).mockReturnValue(ctx);
  const remove = jest.spyOn(File.prototype, "delete");
  await expect(capture(camera, true)).rejects.toThrow();
  expect(ctx.crop).toHaveBeenCalledWith({
    width: 1728,
    height: 1728,
    originX: 736,
    originY: 336,
  });
  expect(ctx.resize).toHaveBeenCalledWith({ width: 1024, height: 1024 });
  expect(remove).toHaveBeenCalledTimes(1);
  expect(release).toHaveBeenCalledTimes(3);
  remove.mockRestore();
});

test("document import requests one image, respects cancellation and never deletes the original", async () => {
  const pick = File.pickFileAsync as jest.Mock;
  pick.mockResolvedValueOnce({ canceled: true, result: null });
  await expect(browsePlate()).resolves.toBeUndefined();
  expect(pick).toHaveBeenCalledWith({ mimeTypes: ["image/*"] });
  const original = { uri: "content://documents/1", delete: jest.fn() };
  pick.mockResolvedValue({ canceled: false, result: original });
  const size = jest
    .spyOn(
      Image as {
        getSize: (uri: string) => Promise<{ width: number; height: number }>;
      },
      "getSize",
    )
    .mockResolvedValue({ width: 0, height: 100 });
  try {
    await expect(browsePlate()).rejects.toThrow();
    size.mockResolvedValue({ width: 900, height: 640 });
    const crop = jest.fn();
    (ImageManipulator.manipulate as jest.Mock).mockReturnValue({
      crop,
      release: jest.fn(),
      renderAsync: async () => {
        throw Error("unsupported");
      },
    });
    await expect(browsePlate()).rejects.toThrow();
    expect(crop).toHaveBeenCalledWith({
      originX: 130,
      originY: 0,
      width: 640,
      height: 640,
    });
    expect(original.delete).not.toHaveBeenCalled();
  } finally {
    size.mockRestore();
  }
});
