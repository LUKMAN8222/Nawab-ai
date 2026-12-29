# NAWAB AI — बावा हिंदी Android ऐप इंस्टॉल करने की गाइड

यह पूरा **Native Android ऐप** Kotlin, Jetpack Compose, Material 3 (Gold & Black), Room, `SpeechRecognizer`, `TextToSpeech` और **Gemini Live API** के साथ तैयार है। डिफ़ॉल्ट भाषा **बावा हिंदी (Bawa Hindi)** है।

## 1. क्या चाहिए
- Android Studio Ladybug (2024.2+)
- JDK 17
- Android SDK 35 (Android 8.0+ / API 26+ फोन)

## 2. प्रोजेक्ट खोलकर APK कैसे बनाएं
1. `NAWAB-AI-Android.zip` को Extract करो और Android Studio में **Open** करो।
2. रूट फ़ोल्डर में `local.properties` फ़ाइल में अपनी Gemini API कुंजी लिखो:
   ```properties
   GEMINI_API_KEY=आपकी_असली_कुंजी
   ```
   *(सुरक्षा सलाह: पब्लिक ऐप के लिए अपने सुरक्षित बैकएंड प्रॉक्सी / ephemeral token का इस्तेमाल करो।)*
3. **Sync Project with Gradle Files** दबाओ।
4. USB Debugging चालू करके **Run (▶)** दबाओ या **Build → Build Bundle(s) / APK(s) → Build APK(s)** से `app/build/outputs/apk/debug/app-debug.apk` बनाकर फोन में इंस्टॉल करो।

## 3. भाषा बदलना
ऐप के होम स्क्रीन या सेटिंग्स से कभी भी इन तीनों के बीच स्विच करो:
- **बावा हिंदी (Bawa Hindi)** — डिफ़ॉल्ट
- **ગુજરાતી (Gujarati)**
- **सामान्य हिंदी (Standard Hindi)**

## 4. अनुमतियाँ और सीमाएँ
- माइक (`RECORD_AUDIO`): केवल माइक बटन दबाने पर ही सुनता है। छिपकर रिकॉर्ड नहीं करता।
- कॉन्टैक्ट्स (`READ_CONTACTS`): कॉल या WhatsApp/SMS ड्राफ्ट तैयार करने पर ही पूछता है और हमेशा पुष्टि मांगता है।
- ब्राइटनेस (`WRITE_SETTINGS`), `Notification Access` और `Accessibility Service`: सेटिंग्स टैब से खुद मैन्युअल चालू करो।
- Android 14+ छिपकर लगातार सुनने की अनुमति नहीं देता, इसलिए सक्रिय बातचीत में Foreground Notification दिखेगी।
