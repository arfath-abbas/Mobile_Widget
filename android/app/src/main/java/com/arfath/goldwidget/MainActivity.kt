package com.arfath.goldwidget

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.TextView

/** Tiny screen shown when the app icon is opened. The real UI is the home screen widget. */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val message = TextView(this).apply {
            text = getString(R.string.how_to_add)
            textSize = 20f
            setTextColor(Color.BLACK)
            gravity = Gravity.CENTER
            setPadding(64, 64, 64, 64)
        }
        setContentView(message)

        // Opening the app also refreshes any widget already on the home screen.
        RatesWidget.refreshAll(this)
    }
}
