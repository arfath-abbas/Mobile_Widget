plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.arfath.goldwidget"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.arfath.goldwidget"
        minSdk = 24
        targetSdk = 34
        // CI overrides these with the run number so each build can update the previous one.
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("VERSION_NAME") ?: "1.0"
    }

    signingConfigs {
        create("release") {
            // Fixed key so every APK is signed the same way and installs as an update.
            // This is a hobby app, so the key is kept in the repo for simplicity.
            storeFile = file("release.p12")
            storeType = "PKCS12"
            storePassword = "goldwidget"
            keyAlias = "goldwidget"
            keyPassword = "goldwidget"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}
