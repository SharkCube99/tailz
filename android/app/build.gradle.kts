import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Version comes from ../app-version.json (shared with the web API's /api/app/version, which
// forces older installs to update). Bump it there, never here.
val appVersion = groovy.json.JsonSlurper().parse(rootProject.file("../app-version.json")) as Map<*, *>

// Release signing: android/keystore.properties (gitignored) points at the release keystore.
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "app.tailz"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.tailz"
        minSdk = 26
        targetSdk = 36
        versionCode = (appVersion["versionCode"] as Number).toInt()
        versionName = appVersion["versionName"] as String
        buildConfigField("String", "API_BASE", "\"https://tailz-mauve.vercel.app\"")
        // Identity shown to wallets (Mobile Wallet Adapter). Wallets verify it via /.well-known/assetlinks.json,
        // which must be served without a redirect: the apex tailz.world redirects to www, so use www.
        buildConfigField("String", "WALLET_IDENTITY_URI", "\"https://www.tailz.world\"")
    }

    signingConfigs {
        if (keystoreProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.10.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.core:core-ktx:1.17.0")

    // Solana Mobile Wallet Adapter (Phantom, Solflare, Seed Vault...)
    implementation("com.solanamobile:mobile-wallet-adapter-clientlib-ktx:2.1.0")

    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
