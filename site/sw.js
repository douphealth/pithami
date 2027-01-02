/* Keeps one complete set of files on the phone. A set is taken only if every file has exactly the expected fingerprint,
   and it is never mixed with another one. Both lists are written by test/stamp.mjs; do not edit them by hand. */
const V = 'pithami2-88f9ef89a3';
const FILES = {
  'aim.css': 'sha256-bCoakSPsgS3LMNsatVnHbWbVTloSpL56WerMxJz2dQc=',
  'app.css': 'sha256-7K6ZEUq9Iq1AvbRH6lxd8XUaKh8V7LSXN8bWMZ18ep4=',
  'app.webmanifest': 'sha256-bQdJBL0JsjWXlnbV8t7w0wt8YsLFGmk5/q5zxE+ioU4=',
  'cam.css': 'sha256-pKkizJYiO2KCG6RmetwsqBvPE2LfYN0rFfdqOgAA8/I=',
  'el/door-clearance/index.html': 'sha256-bG139LWF1JlIRG2Waj2/7zAY3mjRKKUAW9B6PyRzhFs=',
  'el/floor-plan/index.html': 'sha256-jFEPzNuNAcZiQbGnRazxKnvy6CIx3+0BYqrxCGUOlus=',
  'el/furniture-fit/index.html': 'sha256-XzCUWZRDW7o4tluG8iMCWPOkxs/+puQhbkhhlkc4ScY=',
  'el/index.html': 'sha256-eki5Q8TMwn7wjuWdKQQPoxqtYSxti975mhooDKc2hnQ=',
  'el/paint-flooring/index.html': 'sha256-n0PT9fkuATMJ+7ZatoAg2Rp8BeBh52xcqRQKgjyaUys=',
  'el/photo-estimate/index.html': 'sha256-JWPT5vHdbayD36goHpBgA7BaI8qNpZuxaEXCU+gmGfE=',
  'el/room-planner/index.html': 'sha256-Btl79qSsLpaFQq40RD5FU5tVODJvCqCc9a4sCCCWb+g=',
  'el/room-scan/index.html': 'sha256-0QOirA2YFCJsC1ARPsXfJflRhe2SsNqk7R7f9vedvXI=',
  'en/door-clearance/index.html': 'sha256-7GRQX6DLyq3rLCZAY/0j/4quR+qOS5mKXYiKLcdLZZQ=',
  'en/floor-plan/index.html': 'sha256-5qVTelQyRbRoYF6Lg/IVqFb7f1HOAI4Tt9UDdt3NwRM=',
  'en/furniture-fit/index.html': 'sha256-msfFfM7dg3pbqXu8x9z8royIroLM0gWXkxkLB7TcfKQ=',
  'en/index.html': 'sha256-jZsZWbBbLCLh2MVTcHYVueakM0gdx22PZxaUz5zEjyk=',
  'en/paint-flooring/index.html': 'sha256-42csO0nuHPj7mwJkJmsGQpUNKYStHyG/vD8TDmI/CCU=',
  'en/photo-estimate/index.html': 'sha256-/E0V56DgQOuBLW83Sna7WFFSPw5QUCqmd9M8s4aDBeU=',
  'en/room-planner/index.html': 'sha256-w0xeV6BDGq4U78KTMisb2pjdc+/JfIEZuZSuKCXEY38=',
  'en/room-scan/index.html': 'sha256-dyq3Dc+DaoLxDssWqHAyXe3cajIfEyrhbBeSXuPDfSk=',
  'extras.css': 'sha256-sOHn9Q7Cc3uC8udHT1xmagYENpqCHT9GNbOQmuGRg4A=',
  'got.css': 'sha256-EDWwB7P4eblNord836uXn/e7VSyJ3QD2olEvLvcZu84=',
  'guide.css': 'sha256-Xx28lxfo0kGReoGnbbV2jwFneE2S+a1+WBLdIWiREyM=',
  'icon-180.png': 'sha256-Adfza4ukITWookpI1Q2HNjzMrznZvO5YIQM4rB0Q55s=',
  'icon-192.png': 'sha256-iMVobTmjUFkcsj1dACHnY4fiFNAKfPDAMxaRGr1NJRw=',
  'icon-512.png': 'sha256-Zyn5WtbrZsDyvYrt7TFWbAtNConfArxNu9LvomRLirE=',
  'icon-mask.png': 'sha256-YT5PmkAJPG9Xlw5QOvRug62whLWuaXO2vbJ5fybfd4M=',
  'icon.svg': 'sha256-jmByTzdl9V6lpN6WBLDcBpnhXwwxAv7yvXF9nTyfHIY=',
  'ideas.css': 'sha256-kpKfq+dEUdekMotuHghWSCIGHa3ZWZbxOKX9C5YHssM=',
  'index.html': 'sha256-jZsZWbBbLCLh2MVTcHYVueakM0gdx22PZxaUz5zEjyk=',
  'js/aim-geo.js': 'sha256-6ucmeahxT5zfWOM33EODV21GAVFiaQZ4dJKVuLzTJfc=',
  'js/aim.js': 'sha256-y81NTYHmYACO6SvkZgawrCSeSmdBGdstfVSjt1zwZ2k=',
  'js/app.js': 'sha256-iicUva/h4AG38jCJ4T9rQRISgLb3xBGRq7U4cMytPHg=',
  'js/ar.js': 'sha256-QoGhZ7fzGHaBSNmwDKjrgb9Viu8t+5vLQVMxVWlARBs=',
  'js/big-files.js': 'sha256-b5HYk5HZ+CgyrF5Io8AMk2y2C9dsiaAW0Ls5hWH41Cc=',
  'js/big-graph.js': 'sha256-bi4ESjFeX6AXlK/jLMHKDnRM8Z4Uhy545srBcTJCA6g=',
  'js/big-worker.js': 'sha256-bjXEakFMR7Nq8J1sKhCvcFj1+50BuLMRoF+4o5o1YrU=',
  'js/big.js': 'sha256-mWSysN2M40BAkCUdsgAk0Y0gHMr58Q5kPH1I3WFvDTE=',
  'js/boot.js': 'sha256-cBzNZoMwh9S7fTYPkQwdxySFdxEZ3Vp1P+NW2yny0+k=',
  'js/brain-check.js': 'sha256-F5tPtc378U8Y+HYrsVSPqitTGsqBlPnfMTNfFBLfSS0=',
  'js/brain-files.js': 'sha256-DrcwvYKqTCOE1TgS7t6GZiPtdyxZfxxhuCmfMZQKoTM=',
  'js/brain-half.js': 'sha256-NTm3YL49Njo7uQCwvpjTMbISPp108sMsOogQyhOKUCg=',
  'js/brain-unpack.js': 'sha256-4YCcHLttjFT9brmcpQnlmaZR9ty82Dbn2nsPMNDgOI4=',
  'js/brain-worker.js': 'sha256-sZiKu3n1gjE6/dcB0M2mkLanADgEu69cHF0/bcB78a0=',
  'js/brain.js': 'sha256-5XZXjqrDbTzuhSF0K70i0aE3sELsCsUwV6O5G1GjX7E=',
  'js/calibration.js': 'sha256-qQ9ffkXD4TDhCGIYloaTigex2PJ98S+qj2TGItm1noI=',
  'js/cam-room.js': 'sha256-Q/ahZIDpFjAHZU0hmXQmwB6yqjwUFBvaEsWI0M2F9Vs=',
  'js/cam.js': 'sha256-1THw8SVRcQENn+MV91TfSHbNLnKIsI6Doiy2W/kHtDw=',
  'js/catalog.js': 'sha256-vmqdt+yWs9Cxh0xvd0UrSgJARVcWJOoX8VI1bPkzdic=',
  'js/clearance.js': 'sha256-tYZjdeFgX03jZ2m1woJqNW+JNSRHSCxe4MEzENh1l7M=',
  'js/core.js': 'sha256-o8dz+puTP/Q3ny3iZ1mqm10HhrUGaLxBtiiYRdi6Sm0=',
  'js/corner-sure.js': 'sha256-xM0HB0TDo1OKwao6krdrxqKCVr9a8ScokbAk83XzXZ4=',
  'js/delivery.js': 'sha256-HBPbF2SB0b9Jy5p8up6fGqC/97yeyJeMXkR2OzJluoQ=',
  'js/demo-home.js': 'sha256-S1WS4WkJwRECqug75ChQBeZpAPJin+ufiakdQtAft38=',
  'js/desk.js': 'sha256-89GmrNaq11mTiZ1vQgMmtmHZjT9L52Y9YNxShiTbXgc=',
  'js/dom.js': 'sha256-F4bZuWnfjbJkIv7Xx5FLe09TJXq3Rj2Du4Wie7TTxUk=',
  'js/draw-more.js': 'sha256-zaBjk3GhD+yRBbm8wIawlvcHo03MMYXwQsoVsCpYaiw=',
  'js/draw.js': 'sha256-94yx2h6lzL9yYxqH0SC1V2isv9aOlnZD6xzPqB4EtaU=',
  'js/drop.js': 'sha256-TsYXoCKmBHTe+QzKRhZ1dkSmYbs8RuufVe8MEy/vcbY=',
  'js/engine-worker.js': 'sha256-sVMOCWXwO72DDRToi/HwbgClzzfd0PlM152i/XLnYkI=',
  'js/engine.js': 'sha256-VDlxtEgYf4XfcD3LId45vz5cJj91tOSVX0UZepqwMwI=',
  'js/film.js': 'sha256-UOBW8a6ByHAHitqKeUlWXz6oFWFsuwGHxdXhbMtNOrg=',
  'js/fit.js': 'sha256-KCr4pX6+OpNroTPQSje/7231zEvspO9xwKXIoTnoaCk=',
  'js/geom.js': 'sha256-LYx5dnzRkyDkvsjfrMZ1ZJk4sdgEwBQ+1RnAS9MHIxc=',
  'js/ground.js': 'sha256-OObMcfJ4kxvg9IWwuFWpKNOwb6lt5Lcb493+m+zj9uU=',
  'js/home-board.js': 'sha256-XCvwcsW7VRrXE1BHr0gaFvfPhXEOHD76KNyPEJi9VZ0=',
  'js/home-fit.js': 'sha256-2MWUPYb3oD9BszGoQymRGKAabwIlz+5tIIIj3ldaw7I=',
  'js/home-put.js': 'sha256-eqKV8QjPRh4fEsIf/xioNsn6obIUM8J5QO/SJ0YOwGQ=',
  'js/ideas-worker.js': 'sha256-wlpzZSO66LBAgnfebPbU7hn5T2Ht/ImUsCXAbIKtFEs=',
  'js/ideas.js': 'sha256-23klqsv/oMIsWUAVQYQqveYKfgy8Gu8QNRhEQfa1YIQ=',
  'js/install.js': 'sha256-Zv/nxV+TKhWSy2LXq/08//GgDcm+2mDjb+xilUAAp3Y=',
  'js/layouts.js': 'sha256-mRnW1Rwf/wMBR89x5BCX9bnGtSEQ0WjZmDJDzUvq7kk=',
  'js/lines.js': 'sha256-d8y6iK8+hyszGHtARYfIe72qy0j9tIL+5kqf9rbHI00=',
  'js/look-plan.js': 'sha256-0MQfT3s3aS9nKp7bcvSTGHdFST0kF5TG+y10hKfj+uE=',
  'js/look-room.js': 'sha256-29XHZOqfhlhwC/u0VeALlVHGQgdHLwzg3D+O/Arrp84=',
  'js/materials.js': 'sha256-y7+oSIuXCrJvs3O7o5iC5BnQRr8mDmdpunTl2dmrk3c=',
  'js/model-access.js': 'sha256-jWI6IoQ2l0aOs01ydfq16omOUvoXY8Um16F0soI95D0=',
  'js/model-integrity.js': 'sha256-aYZfJ59JrgampZAKTmOBVreiDKpVfgsulMsfT5BKTUA=',
  'js/move-in.js': 'sha256-LOe37ukH2zCZFH3wTUKRDFLOFnz6zf7nhUPFA0XPNus=',
  'js/move-kit.js': 'sha256-jP/K7KCHvBIRqhx+1g4IcFkXxqtf5ryked5tVc2vO4s=',
  'js/next.js': 'sha256-PbFHN2trPJDYhKqCT9BRrS363h9zeG2uQZ6rTeVOFV8=',
  'js/onward.js': 'sha256-ihQWg/t7rdsJMGguqzr4hzqEnGUPVoNrG00VfbHQ4yA=',
  'js/path.js': 'sha256-P7UGmiYGAsArcEGBynJBIBWmhGCGkBZhuh3I70eb66U=',
  'js/pay.js': 'sha256-KZJpcwdyrB1NVS+A+JsYrZRmvkuwVRl5s4L+LsQE4XM=',
  'js/photo-cam.js': 'sha256-7DrtUPKBP2k23Yi7p8riHne1Zpdjj4CwUfJxhbfXWjY=',
  'js/photo-edge.js': 'sha256-lsTySA9oyyHA5DJ4aCc/TEMQGm657JeP81bqurD/zqM=',
  'js/photo-keep.js': 'sha256-/Cm/q2vw2ieNUzJrmrWMNRhZ4GjSMNnO1FGAhD+WuTY=',
  'js/photo-marks.js': 'sha256-oDwcwfOMrvOimHElJXrk6cfPsTYED4mxBPLECTrGSRI=',
  'js/photo-room.js': 'sha256-1J5L4mA1wEC+UQcd7KkOpJMAYix/HkupSYa+SkN1uws=',
  'js/photo-sheet.js': 'sha256-7I/SUylTZaMYcsIfd9BMPu8Pxe0PBmn1JPMLqPdOwuQ=',
  'js/photo.js': 'sha256-5SCG6IctIQtapYsYZT2iDRzCMcsEVzei8UEiASHEH4Q=',
  'js/picture.js': 'sha256-G5V0SSk8V5Al1baGR8uAoIDsLZIN79CaY7NNc1TY5sY=',
  'js/plan.js': 'sha256-l9oXB5rVOgmbZ6JDt9vAUj31xnpyh4kmEyqwFU4PFuw=',
  'js/plans-worker.js': 'sha256-bTSw+8J3JXd3XOC1TiNgZl8d6HxVQj0YRqrsu9asf/s=',
  'js/plans.js': 'sha256-1ieiHB1o0aTqurKiY+np1cRCFLA9hA4v+SUjj4yR7Uo=',
  'js/print.js': 'sha256-vrsWHNM9dpiJlJr/d79rcOa5mUbmBEX3EmfxJNZEjEY=',
  'js/product-read.js': 'sha256-5w/SkRrdKyQEOZpbfQLBAj4RAKA3cqwwAZf5A20o8uM=',
  'js/products.js': 'sha256-bos5gRaqvNqnviZpWwi7pB+IpaBC/uYQ1OOjAGT5JjE=',
  'js/push.js': 'sha256-XM8K90sGCbgivQupNORW53QanjfUGOoQxhsoTkvZb5w=',
  'js/qr.js': 'sha256-FukbFEQOyIiSO0ZYoRe0dLWg+4dX17N6BvVY4q3bxT8=',
  'js/quick-drawing.js': 'sha256-Oatdh+oAozy8gtHHP7RjnUSrIyDV7+yzSf4zdGrE+aI=',
  'js/quick-fit.js': 'sha256-ePft7xl8CK+5iiX2PmDxgujdKj2+zlrtDnHjaSmlW4Y=',
  'js/real-room.js': 'sha256-YJlms/QXkm1ln7t+81CA5jt8VCqX8saaZmUAngBAICQ=',
  'js/real-worker.js': 'sha256-H3+NYDIOVq/7ArsFmMIq+jYyBu/sYNLBHS8HVQwcMeQ=',
  'js/real.js': 'sha256-t1JEKA1bODxoE/JDjJ8lj5QTRrCvSpopiK3eb8Wxufo=',
  'js/report.js': 'sha256-KdMM2OlQqEQHWJKjQL/T6xTUluTK+6viRe6zKU/PvHs=',
  'js/roomplan.js': 'sha256-yfMgKe9+L4s8awI2QngOkRKB5lW8wEK22jxeslXNkzY=',
  'js/scale.js': 'sha256-gLR0p1l11h9B3wHEzt7JtuI8D8CP31HWLXfEPT3tOe4=',
  'js/scan-geo.js': 'sha256-5axUqraLcYHg0axqd6GVxmrAqn8JF2g+L734I/atSOA=',
  'js/scan-live.js': 'sha256-7SWgTeXUq9kcBDNvSmU6vC+aayIea2aFIQhId1GW+5o=',
  'js/scan-photo.js': 'sha256-co+EcM6TaNutmCStl6Q1zFBQ61NKqA9JG79321CUxHs=',
  'js/scan-room.js': 'sha256-subDY5T0ysdj/xCSjQebSMpGTvhL+O+59gFSiZZfA4Y=',
  'js/scan-walls.js': 'sha256-sjRQffCB6SW/wEvihSQ5pY2lv+QwVc1Z4fhJe+fI58o=',
  'js/scan.js': 'sha256-10il8sekeAGcg31R36Vx1+2W9i6kb96LxVqBjCzUe4Q=',
  'js/screens/aim.js': 'sha256-6zIxU63JwOlffS0/6yKk3Z8IDbSJ49ub1n8BUsgF8wE=',
  'js/screens/answer.js': 'sha256-R56nu5CnBpZCoN6xYoeySE4NjFxuCA728RCMipfhm/0=',
  'js/screens/better.js': 'sha256-aRMQ4KcazeYWJ+hviEe4J+dNgtQo9FIGkSy/bxC0hcM=',
  'js/screens/cam.js': 'sha256-3VA3J51OfVeXCIb3TVJBBjk+1mg9ddGWOsqyWoJkUvk=',
  'js/screens/capture.js': 'sha256-BN6X1o3Wh1g8TtQh3A6MZnbnGYauaR2iGnmbZRhhH4Q=',
  'js/screens/compare.js': 'sha256-gdCWcuINvl2XVRA5c7gy0s7bJUc0dsl1+gjbqzBd/kQ=',
  'js/screens/doubt.js': 'sha256-qcNfHECxF5vaEK8Q1ZRl1AdDUDdqOdeaZeL+AzCzkM4=',
  'js/screens/extras.js': 'sha256-SZaxSdaj6HsoNcI/3rubjyKPF+6O7SABjEoJ2IcSbR4=',
  'js/screens/got.js': 'sha256-V75Zul+FXP2ybn2FBQ9duRUwu4GdBnboRybE6aQI9eg=',
  'js/screens/home.js': 'sha256-YOdQnvANmUok2xMMs9X39G8BfQKY/K/MxizMllEs4mo=',
  'js/screens/ideas.js': 'sha256-h/TMT3Vte3HgRxJcHv5mYT9DhVYLqc9Rdz8+qjf9DKc=',
  'js/screens/look-sky.js': 'sha256-nCDjJz3Ejx5sePKUuIwaeeXdPtjbvMoUu3QMDvIvZDA=',
  'js/screens/look.js': 'sha256-fszJRfNgrJMlQlq5X1Kko6n3sbCR/u+IafYoYtJ9nfY=',
  'js/screens/materials.js': 'sha256-j9YYGOtYmPap1o+xPrjkezSWTKv0Gq7Yp6ZsyAjIcJ0=',
  'js/screens/menu.js': 'sha256-ZkCuFP3r5NURAb3/4MULQS5PjJHPVr1V/wTzgsZ7r9k=',
  'js/screens/openings.js': 'sha256-CClimuk224rJ7bAvSTH1mOpxnaOkCNpg2NMRyjFaKvA=',
  'js/screens/pick.js': 'sha256-ld5C8A/QDTVcB9zL6MRarZuhp2XlKCiQrBW7CKx38uk=',
  'js/screens/plans.js': 'sha256-+DZCIr2W8lgDv5AqsEJvzxaTvivo+DX8Yokw1efVtzE=',
  'js/screens/point.js': 'sha256-q/jkNoDGHIf+flGEEEZ8oAlvWPODwoy1Rf77M2lo6h8=',
  'js/screens/ready.js': 'sha256-XvRNL1QGu6GjyXbo8/E2LIJqwV6Nsw9Pz/0FCRJcFMY=',
  'js/screens/rooms.js': 'sha256-jtfM1Nt+qRQxV02wAIZ7/VqWJUptTDZNRK/FSTQyJfo=',
  'js/screens/scan.js': 'sha256-/BuNwIG736rZ+2AnhAWKCNZ79+J423dhS35HgmC8KNQ=',
  'js/screens/shape.js': 'sha256-hmUK9FhmgiOoYUxBDFuwguZ4DCe69laHIjNUH7OrvF0=',
  'js/screens/shelves.js': 'sha256-KN0Q87ipXalYfvZOZTfp/nrGQaGsYtpG1q464g35UmY=',
  'js/screens/shop.js': 'sha256-0e1w723MoPwUZ0zUi+p5Xz/9N8JSsv5Fr381DuOIkco=',
  'js/screens/size.js': 'sha256-OZu4WrDd9PvN9YwR6kIL5zrdsn9TlIv3E0LVwYOMSNg=',
  'js/screens/snap.js': 'sha256-UqPDZSOGbhTTjgpNIAJLNHoBCr0Usugem11FfkXzEQA=',
  'js/screens/tape.js': 'sha256-bNiclCPtmBQ5UsEHkQg/59FFqeU8Let+Q8E0c+5s/B4=',
  'js/screens/trace.js': 'sha256-vDkjGuUCpDOpoT01EmepaEXFjfLyKYMV0nulzZUDIgE=',
  'js/screens/trial.js': 'sha256-N1d0522SJI4O4E3MEoA3O+XDUNZl48hPjjNATxTO3uY=',
  'js/screens/way.js': 'sha256-rlIewmCKaMg7stz9qcygYTfgJWZA61P5ypnU6VkkRH8=',
  'js/see-place.js': 'sha256-6JokS6/sjUHYnJ+/duRDo9sflMvN1iXXrMsuHfBdXOw=',
  'js/see-worker.js': 'sha256-KsAKESoOALL4Hzqb3S7cXIhdWa0OzZUbMDBBWHcAedQ=',
  'js/see.js': 'sha256-/5rH6i8EhTidxLLRSW4IFN+Vr6p9MazgYjvD+iQoh50=',
  'js/settle.js': 'sha256-k8KVV5s0/ISwjC/QwazEgJYVTmYjdIoHaOXLlDJoc/U=',
  'js/share-code.js': 'sha256-H84sDkhexUEIO+c3+p5PgvPJwNbaOf9gRgUFaEhl44Y=',
  'js/sheet-worker.js': 'sha256-zq9l7HWiSvzWnjpjDBbEmVrVQGgNovg96LaQ0EYQehM=',
  'js/sheet.js': 'sha256-jvMFtVXyzTMA6g7u6ytarkOYmHVSzCfqB1kjfuanl+k=',
  'js/shop-card.js': 'sha256-Ft2OLDv4m/GJ/iqFM1t+NV7Svf8WJ6YtO1K8Q2nDWlo=',
  'js/site.js': 'sha256-o5QHNCDZkzATmdXjxMk4jtf93YvBmT+QFYMp4NWhlE8=',
  'js/snap-geo.js': 'sha256-dP+9GEnFgP+oPX+oMG+5IJekcyIlvNK9QUjl22Q0Klg=',
  'js/snap-worker.js': 'sha256-w9H/dH/5rWyECZipJsZy9iTAEBl6YU3hKPvwRAudnlM=',
  'js/snap.js': 'sha256-FzljJe8EyUqd7fvp+hz8Ij6oGp8FNd3481TNSxLNky8=',
  'js/start-kit.js': 'sha256-ky/Zs9IMYyAVuhUSqiotWLTGdYp/T/cA5vqWiCyCr44=',
  'js/starter.js': 'sha256-3UNOtK/0qR2y78cUgc5CQyJcwAtBp98MMPRLrynQ21c=',
  'js/status.js': 'sha256-OI21AakWhR1rJNC+kCS6ci0l52ekfdRzlpxeASEt5M8=',
  'js/store.js': 'sha256-ts+O4AUes35c5/iRtodFe4XlOTa+RAgL+AJ+LQfFURg=',
  'js/sure.js': 'sha256-0LLsblrshsWDN7JEewmg2C8QcRhbzmaFpDZcvmMuvKw=',
  'js/tape-check.js': 'sha256-C3ckkncuJJwKM1r9yrW7dlYLM5MR3QVo/xeWKUTue2Y=',
  'js/taste.js': 'sha256-Eim2K+Xl2tPEL6f9atsbBx+s9KaBzsurR1urkPHbBEE=',
  'js/things.js': 'sha256-cS1t/yRE9QkxdT5wJQ1OIiRQy8G8YOfh74/P3QRwFf4=',
  'js/three/base.js': 'sha256-C2ux09vdvbjgLldMAJOkYcn6A0KVj9EUFP2ZvdxqmK8=',
  'js/three/flat.js': 'sha256-EUuDveuAGmki03JM3dnT1EaLQsDV4mbHaR1LYrYtQUY=',
  'js/three/gl.js': 'sha256-fQSjNRi++DNLeSDsytRyuI3VwjbEi73D0tvwToFsOhQ=',
  'js/three/hands.js': 'sha256-FJJnhDGa3ElUuXigXaQnohJDbInm9VmsHVam9gvOpuk=',
  'js/three/home.js': 'sha256-ZJ9/CaVXebhT2mR7m43+ozuyV8Otg53DfuhuTiHlbmI=',
  'js/three/index.js': 'sha256-xv//qr4WlVHfrtNSCQeC+t97iokYINKjpbsjzI8gDwk=',
  'js/three/light.js': 'sha256-bC6teV+EDIE9isAnus1T+jIL5ddiu/k6qAQ6xqfELpo=',
  'js/three/mesh.js': 'sha256-IXn52QnFeVCqOVk9cFUVlA1nCrWDYqzcGejDkl7WbjA=',
  'js/three/pixels.js': 'sha256-nxVOh/1zkLaI//R63XvDYWg979lJiYrXimgN0/W72F0=',
  'js/three/plan-view.js': 'sha256-8YOIvs/8JW7Wkl9qw/ALMRDZczxZl5s88UxY7OCrZlo=',
  'js/three/real.js': 'sha256-m6a36fu1JXD2hncvunJ/NZvj8V5PU+RXRabGr196zYw=',
  'js/three/room.js': 'sha256-Fw/TY7zEXru548rsfY+/ACtSkPxWXzQmE16OYZlD+iI=',
  'js/three/shaders.js': 'sha256-4eCmsnp1T+TA5yIMyPg3GZq1PiERH2Z8f3/v8H0G9Ng=',
  'js/three/shapes-more.js': 'sha256-LN3jkP5XHHvnszEZMqx3hhjeddNV6jAt9oAB/yXBN8g=',
  'js/three/shapes.js': 'sha256-rv6EHwO30u5QcvulJCWxKXtFrTsUa6//p4xX6aPnJ+c=',
  'js/three/shot.js': 'sha256-vtkEXzhELM++80bYwxBO/XO6qHekFuQWbsYXH4Sibsk=',
  'js/three/stage.js': 'sha256-/j9grvyM0n1Sq0CdQyvCqGyxZYDzkkzgSPCMX3k3984=',
  'js/three/style.js': 'sha256-cBhSj+2imRUPlJaROEzeeTKzCWaS/3gyLOVMosa1hjs=',
  'js/three/sun.js': 'sha256-urYjPfozQYBAuQx2qsWPwKgfELSpECi3k8DC2GZ0H1U=',
  'js/three/usdz.js': 'sha256-3YYkltym4e95LKTsPYbwx6F09lTh+tkc6kT7JpwkH4s=',
  'js/three/walk.js': 'sha256-rPb4+jlso1zGUskWySxnxkktzuDLhwdJFxZTtZGeFXg=',
  'js/trace-worker.js': 'sha256-m1jyfh3Uei1xvpzYWdL7PIlQxjQrATbXEZ4krLWtj+Q=',
  'js/trace.js': 'sha256-EHLadZK9zyT0mZDab9BrepPe9ibSXKSdCcKn4lUxXgQ=',
  'js/track.js': 'sha256-u+BeNcaURVQqhaUIxiqYN7sKq4511ZluGZhh/6r+3xg=',
  'js/tv-find.js': 'sha256-Etb+MCVW0/nJl1nvtOLAm+PrroYoWFkSkELJsgeQH0A=',
  'js/tv-size.js': 'sha256-0W/lmISc4IpKIgjAZsMRU+5uxIqDc3rjXmGP5gE1PTk=',
  'js/units.js': 'sha256-eort3d6hqPbiMQa8ne20IFg/27lcBLtar3jewTKu0SI=',
  'js/unknown.js': 'sha256-P93+HBg13OfZysmq1ZTGs9aF60kSxI1EwGKaFUgA1hI=',
  'js/vendor/ort/ort-threads.js': 'sha256-MO0LXNEYLt6TH+pEivtWfU3HBeyVevCfEIor5fdw2sM=',
  'js/vendor/ort/ort.js': 'sha256-wh2cMm1FOkphOYJwyATVl54RhUBZfLDAf3s9ZOYJgjQ=',
  'js/view.js': 'sha256-NW1qzB1+HSE98ikXE3q9U9TzWCWtL3OtxllW7PdqaDo=',
  'js/views.js': 'sha256-hSewWKCz0xjYYaDv6NrIuyi6xzzOV84hzku/rt33Zag=',
  'js/walk.js': 'sha256-t+e4WQw5KN4PFNo6fa9wpTPH/cHgfFos3bW9KVpP+t4=',
  'js/way-draw.js': 'sha256-sj0Akxwwh226KvM7jAu3X4YzJRFaKjmZHB49zgBMyLg=',
  'js/way-parts.js': 'sha256-ESiAoPX7tRu8ML0OTl9ZcI7vPiRkXPg/vUIOf5FluXQ=',
  'js/words-aim.js': 'sha256-2rfZ4mdcRBMOmcisu22fNP6Y1vMswUszprb3r/wa3/s=',
  'js/words-cam.js': 'sha256-bnekbL0rnb8Qxb3D0W47Whr0X79EHASytqlCBOL49E0=',
  'js/words-extra.js': 'sha256-XFU/UU5x3R+6NsJNffrFLH/+dmFRHIGJ2s2qkn7iaXs=',
  'js/words-got.js': 'sha256-yuDTBitm8NcFRq9+LD1CBA2J74a8IppNME8SFkfVE/E=',
  'js/words-ideas.js': 'sha256-AUfgjCQ4VzF3R4AujC6k+ASaEjTZje2tuvCZoAZdNmM=',
  'js/words-lines.js': 'sha256-8CuWS9+0DA/3rLBZp4C+LuYvZ1LQqDS2Ou46Re1IwtQ=',
  'js/words-look.js': 'sha256-TtMCJ7J4bwH2+hxesH40+gOb3DeT0PcVSz2Egp87Wjs=',
  'js/words-more.js': 'sha256-qWI/AkwgHJSTqOUVCobl4ZPkJTm9CwjlgfEFruhcGLc=',
  'js/words-move.js': 'sha256-L5AbmJeHGnWHHLcJ+Rc2KhwUjQY9QQLEQ3K49QP5/5k=',
  'js/words-pieces.js': 'sha256-Df8Y2kvPl9mWfQuRavUvDjtSR79HcT8MxJSOk6hHJJQ=',
  'js/words-plans.js': 'sha256-KIwRnAtFj/MiZ4KXSpI9v2/V1R2TJXNks6tmb9cyCd0=',
  'js/words-real.js': 'sha256-3FcnChsYDHkJlGNVZwAttsU37N77g+BMQB+uaL2LLz4=',
  'js/words-scan.js': 'sha256-+oIcJnAVHKZq1ZRzuYrOdha3AJ97wlQZ3/wHgy2dhb8=',
  'js/words-see.js': 'sha256-y6ZZsbOpiCYhT5kfTXbfeMVBNG2wV0L8s021bfiPIio=',
  'js/words-snap.js': 'sha256-08IUiKGfEB/wO1Cf9VVac3qGW54PGTXpVbn8fNwziFM=',
  'js/words-start.js': 'sha256-RLvITfKAdG46OYuMQNjc/Eh6UMrUX4w8BT+1g7FXN1U=',
  'js/words-sure.js': 'sha256-HICNmKZd9fCrEGwTmjKzdC19G9rfNPtXYMc/mEd+lGc=',
  'js/words-trace.js': 'sha256-IGHojHD83cYuyZsjTBEv2AbL3lunfczQF8OF5tOkl3w=',
  'js/words-way.js': 'sha256-umvp+Xmj5hp5bfWWrgDNwo8YE3PIsex0nrD5Uc01CFM=',
  'js/words.js': 'sha256-oYOeiNPmK0dutCsN80SEBDZ3aMEwiHBUv7UsJtmrdIA=',
  'land.css': 'sha256-XH6yvVsHH6NAjgjDt/9wkkgn2FhNWoCW8hpHmBAwWlg=',
  'letter.css': 'sha256-EMOk6Lh2/Y8TYEpEo/oib0EiINbwIrVJoqfMGofQehc=',
  'look.css': 'sha256-X0wX5UJjjMkCLb4IDFANOoepLx7oP9EU5UT0wrqRc3k=',
  'more.css': 'sha256-z9EbY7bT2BmgJ3sbXIzCERqG+kV8WxlnoyXjIvOx3m4=',
  'move.css': 'sha256-qyjfX7eH0bf7NyKtnNk8vzNP6Rot8yNJ41CnPU3WGiw=',
  'pic/bed-s.webp': 'sha256-YIWcsM5Q/3CCNRy0d/ms5FSrI8XH9cdgSpWzMizsHb0=',
  'pic/bed.webp': 'sha256-nzB9Zn0VPf08cW0RUxHAqxxTJdHbXT+DPqkYYU8kRpI=',
  'pic/desk-s.webp': 'sha256-yJ5LbtJ1tXM7PZNDwIbqWLxjmwTjRgcm0pVNWZIfDcM=',
  'pic/desk.webp': 'sha256-f1U1ux/dknTfEnE2e1qsS7OGwUeZAX8CFNrWJuJyAoQ=',
  'pic/door-s.webp': 'sha256-e8HBSPho86LwqsqKT0hab8NDAwsILsi4LSF/snJSqM4=',
  'pic/door.webp': 'sha256-iYQc+5afNBebJ8ApPGBo9FWIKZxnGXvx8KjBTDlLvUo=',
  'pic/phone-el.webp': 'sha256-J1MqL0eG4SO+u2StgkDvf4QAyxpp/4WdyFAv2LNV3Xc=',
  'pic/phone-en.webp': 'sha256-kRzjPuRBG89Ze2TJoxUhu/L0p1jm4TxmjYee/4NXW6A=',
  'pic/sofa-s.webp': 'sha256-XhrEmUPJ4XVXQXBLIX1N5Gmm2hu25Tn9OS0yHf6bzPg=',
  'pic/sofa.webp': 'sha256-D/LDjl1Hd0jHkYwxQZtbI27+Jx19Z/1mYTOdP4z7fYU=',
  'pic/wardrobe-s.webp': 'sha256-Lvq5OgBT1191s9hbYFJ9EEcgHdU9NeDuvMXH5PdbXr4=',
  'pic/wardrobe.webp': 'sha256-l9rAhmbf+Xz8EoFY4hAJ0CcGwfSZxQEPRH4dUCGD3ho=',
  'pieces.css': 'sha256-R03A0US3TYafoSpcudWqARxuPsMSOWXd3Kek5L2bJRA=',
  'plans.css': 'sha256-lhpw4DV6B14wpNs4krGoga6RITUNtO/jkvTXFaCSNQI=',
  'quick-fit.css': 'sha256-t3zGRNhyh1TDORU/CGW6G9ZIWiuaOjgotW1hAmFdFFs=',
  'real.css': 'sha256-nOtQz3P6eJwew0h3NhqI5ss3Kct5Ok+Cu0q2N8mudao=',
  'scan.css': 'sha256-3sp8UIW4tW5dwTIwPsk++iMfC5bY7n3+hcDfkmKgrL8=',
  'see.css': 'sha256-uXZrmwqVq+ez9LbxK/LRs+7qbIgpLJMf6Fsi1pUTFlY=',
  'snap.css': 'sha256-/Y2hWjL9DmF8evQMxktMmYZhgh1zf0ly9XxEypBSr+c=',
  'start.css': 'sha256-y9vAmyRbKjZBd0vA2UpWMYYCL35+qAuzELEFD5QtgU0=',
  'trace.css': 'sha256-AuY1JNs616pj+5z8ZptzVKT8UBg2DIWhnm3qrZSBjTw=',
  'way.css': 'sha256-IlaC+q3gQTXiDDKeQS7jilpNl89L1mBc1MoGe67IftY='
};
const CORE = [
  'app.css',
  'app.webmanifest',
  'el/index.html',
  'en/index.html',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-mask.png',
  'icon.svg',
  'index.html',
  'js/aim-geo.js',
  'js/app.js',
  'js/boot.js',
  'js/cam.js',
  'js/catalog.js',
  'js/clearance.js',
  'js/core.js',
  'js/delivery.js',
  'js/dom.js',
  'js/draw-more.js',
  'js/draw.js',
  'js/engine-worker.js',
  'js/engine.js',
  'js/fit.js',
  'js/geom.js',
  'js/ground.js',
  'js/home-board.js',
  'js/install.js',
  'js/layouts.js',
  'js/look-plan.js',
  'js/look-room.js',
  'js/model-access.js',
  'js/move-in.js',
  'js/move-kit.js',
  'js/next.js',
  'js/onward.js',
  'js/path.js',
  'js/pay.js',
  'js/plan.js',
  'js/print.js',
  'js/product-read.js',
  'js/products.js',
  'js/push.js',
  'js/quick-drawing.js',
  'js/quick-fit.js',
  'js/report.js',
  'js/roomplan.js',
  'js/scan.js',
  'js/screens/answer.js',
  'js/screens/capture.js',
  'js/screens/compare.js',
  'js/screens/doubt.js',
  'js/screens/home.js',
  'js/screens/menu.js',
  'js/screens/openings.js',
  'js/screens/pick.js',
  'js/screens/point.js',
  'js/screens/rooms.js',
  'js/screens/scan.js',
  'js/screens/shape.js',
  'js/screens/size.js',
  'js/screens/trial.js',
  'js/screens/way.js',
  'js/share-code.js',
  'js/shop-card.js',
  'js/site.js',
  'js/start-kit.js',
  'js/status.js',
  'js/store.js',
  'js/sure.js',
  'js/taste.js',
  'js/three/base.js',
  'js/track.js',
  'js/units.js',
  'js/walk.js',
  'js/way-draw.js',
  'js/way-parts.js',
  'js/words-aim.js',
  'js/words-more.js',
  'js/words-move.js',
  'js/words-pieces.js',
  'js/words-scan.js',
  'js/words-start.js',
  'js/words-sure.js',
  'js/words-way.js',
  'js/words.js',
  'land.css',
  'letter.css',
  'more.css',
  'pic/bed-s.webp',
  'pic/desk-s.webp',
  'pic/sofa-s.webp',
  'pic/wardrobe-s.webp',
  'quick-fit.css',
  'start.css',
  'way.css'
];
const PACKS = {
  'guides-en': f => /^en\/.+\/index\.html$|^guide\.css$/.test(f),
  'guides-el': f => /^el\/.+\/index\.html$|^guide\.css$/.test(f),
  '3d': f => /^js\/three\/|^js\/(views|film|ar|screens\/extras|screens\/look|look-|words-extra|words-look)/.test(f) || /^(extras|look)\.css$/.test(f),
  'tools': f => !/^((en|el)\/.+\/index\.html|guide\.css)$/.test(f),
  'all': () => true
};
const first = () => caches.keys().then(keys => keys.some(k => k.startsWith('pithami-')));
const url = f => f === 'index.html' ? './' : f.endsWith('/index.html') ? f.slice(0,-10) : f;
const pause = ms => new Promise(r => setTimeout(r, ms));
async function fetchVerified(f, retries = 2) {
  const key = url(f), integrity = FILES[f];
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // asks the server whether the copy in the browser is still the same one, instead of loading it twice; the fingerprint decides either way
      const r = await fetch(new Request(key, { cache: attempt ? 'reload' : 'no-cache', integrity }));
      if (!r.ok) throw new Error(f + ' ' + r.status);
      return r;
    } catch (x) {
      lastErr = x;
      if (attempt < retries) await pause(150 * (attempt + 1));
    }
  }
  throw lastErr;
}
async function cacheGroup(c, list, concurrency = 4, retries = 2) {
  const queue = list.slice();
  let error = null;
  async function worker() {
    while (queue.length && !error) {
      const f = queue.shift(), key = url(f);
      try {
        if (await c.match(key)) continue;
        const r = await fetchVerified(f, retries);
        await c.put(key, r);
      } catch (x) { error = x; }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (error) throw error;
}
/* What the older set holds and this one also needs, byte for byte: taken over instead of thrown away, so that the 3D, the guides and
   the photo parts still work without internet after an update. net: a file that did change, and every page (its headers count too), is asked for once. */
const fits = async (f, b) => 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', b)))) === FILES[f];
async function carry(net) {
  const c = await caches.open(V), done = new Set();
  for (const n of await caches.keys()) {
    if (!/^pithami2-/.test(n) || n === V) continue;
    const old = await caches.open(n), queue = (await old.keys()).slice();
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const q = queue.shift(); let f = new URL(q.url).pathname.slice(1); if (!f || f.endsWith('/')) f += 'index.html';
        if (!Object.hasOwn(FILES, f) || done.has(f)) continue; done.add(f); const key = url(f);
        try {
          if (await c.match(key)) continue;
          const r = await old.match(q), same = r && await fits(f, await r.clone().arrayBuffer());
          if (same && !(net && f.endsWith('.html'))) { await c.put(key, r); continue; }
          if (net) try { await c.put(key, await fetchVerified(f, 0)); } catch (x) { if (same) await c.put(key, r); }
        } catch { /* it comes from the internet the next time it is needed */ }
      }
    }));
  }
}
addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V);
  const core = CORE.length ? CORE : Object.keys(FILES);
  try {
    await cacheGroup(c, core, 6, 2);
  } catch (error) {
    // Preserve last complete version: discard incomplete generation completely.
    await caches.delete(V);
    throw error;
  }
  await carry(true).catch(() => {});
  if (await first()) await self.skipWaiting();
})()));
addEventListener('activate', e => e.waitUntil((async () => {
  const old = await first();
  await carry(false).catch(() => {}); // what came in since this set was fetched
  for (const n of await caches.keys()) if (/^pithami(?:2)?-/.test(n) && n !== V) await caches.delete(n);
  await self.clients.claim();
  if (old) for (const c of await self.clients.matchAll({type:'window'})) c.navigate(c.url).catch(()=>{});
})()));
addEventListener('message', e => {
  if (e.data === 'go') { self.skipWaiting(); return; }
  if (e.data && e.data.ask === 'core' && e.ports[0]) {
    e.waitUntil((async () => { const c = await caches.open(V), kept = new Set((await c.keys()).map(q => q.url)), have = CORE.filter(f => kept.has(new URL(url(f), self.location).href)).length; e.ports[0].postMessage({ ok: have === CORE.length, have, total: CORE.length }); })());
    return;
  }
  if (e.data && typeof e.data === 'object' && e.data.pack) {
    const name = e.data.pack, match = PACKS[name] || PACKS.all, port = e.ports && e.ports[0];
    e.waitUntil((async () => {
      const c = await caches.open(V), want = Object.keys(FILES).filter(match);
      let cached = 0, failed = 0;
      const queue = want.slice();
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (queue.length) {
          const f = queue.shift(), key = url(f);
          try {
            if (!(await c.match(key))) { const r = await fetchVerified(f, 2); await c.put(key, r); }
            cached++;
          } catch { failed++; }
        }
      }));
      if (port) port.postMessage({ ok: failed === 0, pack: name, cached, total: want.length, failed });
    })());
  }
});
// Every file this worker hands out carries the headers that let the recognition nets use several
// processor cores, whatever the host sends. Without them the large second look is switched off.
const alone = r => { if (!r || r.status === 0 || r.type === 'opaqueredirect') return r; const h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy','same-origin'); h.set('Cross-Origin-Embedder-Policy','require-corp'); h.set('Cross-Origin-Resource-Policy','same-origin');
  return new Response(r.body, {status:r.status, statusText:r.statusText, headers:h}); };
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  let f = u.pathname.slice(1);
  if (!f || f.endsWith('/')) f += 'index.html';
  if (!Object.hasOwn(FILES,f)) return;
  const key = url(f);
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(key);
    if (hit) return alone(hit);
    let r; try { r = await fetch(new Request(key, { integrity: FILES[f] })); } catch (x) {
      // no internet, or the site has moved on and this file is no longer the one that belongs to this set: look for the new set now
      self.registration.update().catch(() => {}); throw x;
    }
    if (r.ok) c.put(key, r.clone()).catch(() => { });
    return alone(r);
  })());
});
