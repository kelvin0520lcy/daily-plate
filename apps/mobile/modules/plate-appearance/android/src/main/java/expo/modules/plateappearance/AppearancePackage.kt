package expo.modules.plateappearance

import android.app.Application
import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import java.io.File
import java.io.IOException

/**
 * Sets the chosen mode before Android creates the first window, so that the page,
 * the navigation bar and the window behind them all start in it. Later changes
 * come from JavaScript, and Android keeps them while the app is running.
 */
class AppearancePackage : Package {
  override fun createApplicationLifecycleListeners(context: Context) =
    listOf(object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) {
        when (saved(application)) {
          "light" -> AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO)
          "dark" -> AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_YES)
        }
      }
    })

  /** Written by src/platform/appearance.ts. Missing until a mode is chosen. */
  private fun saved(context: Context) = try {
    File(context.filesDir, "appearance.txt").readText()
  } catch (_: IOException) {
    null
  }
}
