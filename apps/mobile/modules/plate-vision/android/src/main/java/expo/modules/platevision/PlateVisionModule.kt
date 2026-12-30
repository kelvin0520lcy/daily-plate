package expo.modules.platevision

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel

class PlateVisionModule : Module() {
  // Only immutable assets live across requests. Each interpreter owns its
  // input and tensor buffers, and releases them when this scan completes.
  private val resources by lazy {
    val assets = requireNotNull(appContext.reactContext).assets
    val labels = assets.open("plate-labels.txt").bufferedReader().use { it.readLines() }
    require(labels.size == 2024)
    model(assets) to labels
  }

  override fun definition() = ModuleDefinition {
    Name("PlateVision")
    AsyncFunction("classify") { encoded: String ->
      val input = pixels(encoded)
      val (mapped, labels) = resources
      val scores = arrayOf(ByteArray(labels.size))
      val weights = mapped.duplicate().order(ByteOrder.nativeOrder())
      // Use the CPU kernels. The default delegate probes an unsupported ARM
      // instruction on Android 15 emulators and exits before Kotlin can catch it.
      val options = Interpreter.Options().setNumThreads(2).setUseXNNPACK(false)
      Interpreter(weights, options).use { runtime ->
        require(runtime.getInputTensor(0).numBytes() == input.capacity())
        runtime.run(input, scores)
      }
      val values = scores[0].map { it.toInt() and 255 }
      values.indices.sortedByDescending { values[it] }.take(5)
        .filter { it != 0 && values[it] > 0 && !labels[it].startsWith("/") }
        .map { mapOf("name" to labels[it], "score" to values[it] / 256.0) }
    }
  }

  private fun model(assets: AssetManager): ByteBuffer =
    assets.openFd("plate.tflite").use { fd ->
      FileInputStream(fd.fileDescriptor).use { stream ->
        stream.channel.map(FileChannel.MapMode.READ_ONLY, fd.startOffset, fd.declaredLength)
      }
    }

  // The bundled quantized model uses unsigned RGB bytes, not float pixels.
  private fun pixels(encoded: String): ByteBuffer {
    require(encoded.length <= 1333336)
    val data = Base64.decode(encoded, Base64.NO_WRAP)
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(data, 0, data.size, bounds)
    require(bounds.outWidth in 1..1024 && bounds.outHeight in 1..1024)
    val source = requireNotNull(BitmapFactory.decodeByteArray(data, 0, data.size))
    val size = 192
    val scaled = Bitmap.createScaledBitmap(source, size, size, true)
    val colors = IntArray(size * size)
    scaled.getPixels(colors, 0, size, 0, 0, size, size)
    if (scaled !== source) scaled.recycle()
    source.recycle()
    return ByteBuffer.allocateDirect(colors.size * 3).order(ByteOrder.nativeOrder()).apply {
      for (color in colors) {
        put((color shr 16).toByte())
        put((color shr 8).toByte())
        put(color.toByte())
      }
      rewind()
    }
  }
}
