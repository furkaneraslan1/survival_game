# Son Nöbet · Survival Game

Son Nöbet, seyrek evlerin ve ormanların yer aldığı açık bir köy haritasında geçen üçüncü şahıs zombi hayatta kalma oyunudur. Tarayıcı prototipi Three.js ve Vite ile çalışır. Açılışta Türkçe veya İngilizce seçilebilir.

## Yerelde çalıştırma

```bash
npm ci
npm run dev
```

Oyunu [localhost:5173](http://127.0.0.1:5173/) adresinde açın. Üretim sürümü için `npm run build` komutu `dist/` klasörünü oluşturur.

## Oynanış

- **WASD**, **Shift** ve **fare** ile hareket edin, koşun ve etrafa bakın. **Sol tık** saldırır. İyileşmediğiniz sürece beş zombi ısırığı oyunu bitirir.
- **E** ile kapıları açın ve eşya toplayın. **Tab** envanteri, **M** arazi haritasını açar. Çantasız 3, küçük çantayla 6, büyük çantayla 9 eşya taşıyabilirsiniz.
- Baltayı bazı evlerde bulabilirsiniz. Ağaca üç kez vurup yerdeki 3 odunu **E** ile alın.
- **B** ile zemin (2 odun), duvar (3), kapılı duvar (4) veya çatı (5) seçin. Sol tıkla yerleştirin. **R** duvarı karonun diğer kenarına alır ve **X** yerleştirmeyi bitirir. Çatı karşılıklı iki duvar gerektirir.

Rastgele yol başlangıç noktaları, gruplar hâlinde dolaşan zombiler, tek katlı evler, atölyeler ve merdivenli çiftlik evleri bulunur. Yeni oyun dünya durumunu sıfırlar.

## Unity köy sahnesi

`unity/` ayrı bir Unity 6.3 projesidir. `unity/Assets/Environment/Village.glb` dosyası tarayıcıdaki arazinin, yolların, binaların, iç mekânların ve bitki örtüsünün dokulu bir kopyasını içerir. Ağaç ve bitki tekrarları GLB içinde instancing verisiyle saklanır. Hareket, zombi yapay zekâsı, envanter, çarpışmalar ve inşa mantığı tarayıcı sürümünde çalışır. Unity Web derlemesi henüz üretilmedi.

1. Unity Hub'da `unity/` klasörünü proje olarak ekleyip `ProjectVersion.txt` dosyasındaki Editor sürümüyle açın.
2. glTFast paketi içe aktarmayı bitirince **Son Nobet → Open Village Preview** menüsünü kullanın. İlk açılışta köy varlığını, kamerayı ve aydınlatmayı içeren önizleme sahnesi oluşur.
3. Tarayıcı sahnesini yeniden dışa aktarmak için geliştirme sunucusunu açın. `/?unity-export` adresinde tarayıcı konsolundan `await window.exportUnityVillage()` çağrısı GLB verisini döndürür.

[Unity glTFast Editor içe aktarma kılavuzu](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.14/manual/ImportEditor.html)

## Performans ve yayına hazırlık

Tarayıcı sürümü arazi detaylarını bölgesel GPU gruplarıyla çizer. Uzak çimen ve çalı gruplarını eler ve yüksek çözünürlükte çizim tamponunu yaklaşık 3,7 milyon pikselle sınırlar. Zombiler oyuncuya yakın bölgelerde etkinleşir. Donanım bazında FPS hedefi henüz ölçülmedi.

Mevcut web oyununu sunucuda çalıştırmak için `dist/` statik olarak sunulabilir. Unity sürümü hazır olduğunda Web modülünden ayrı bir Release derlemesi alınmalı ve kullanılan sıkıştırmaya uygun sunucu başlıkları ayarlanmalı. Bu prototip tek oyunculudur. [Unity Web dağıtımı](https://docs.unity.com/en-us/engine/6000.0/manual/platform-specific/webgl/building-distribution/deploying)
