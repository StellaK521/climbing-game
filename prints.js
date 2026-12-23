// Pictures that are printed on tops. Each one is drawn on a canvas. See "print" in clothes.js.

// A strip of mountains, pine trees and a misty shore. Its two ends fit together, because it goes all the way around the top.
function drawMountains(g, w, h) {
  const rnd = makeRandom(77), turn = Math.PI * 2;
  // Soft noise that repeats after the whole width
  const table = Float32Array.from({ length: 65536 }, () => rnd());
  const noise = (x, y, cells) => {
    const i = Math.floor(x * cells), j = Math.floor(y * cells), u = smooth(x * cells - i), v = smooth(y * cells - j);
    const at = (a, b) => table[(((a % cells) + cells) % cells) + 256 * (((b % 256) + 256) % 256)];
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  // Sharp ridges, high where the noise crosses its middle
  const ridged = (x, y) => [6, 13, 27, 55, 110].reduce((sum, cells, k) => sum + (1 - Math.abs(noise(x + k * 0.13, y + k * 1.7, cells) * 2 - 1)) * 0.5 ** (k + 1), 0);
  const shore = h * 0.86;
  // The skyline: one big top a little right of the middle, and lower ones around it
  const tops = [[0.53, 0.86, 0.17], [0.43, 0.76, 0.15], [0.62, 0.72, 0.14], [0.31, 0.56, 0.13], [0.74, 0.54, 0.14], [0.14, 0.44, 0.14], [0.9, 0.46, 0.14]];
  const skyline = (x) => {
    let high = 0.24;
    for (const [at, tall, wide] of tops) { const d = Math.abs(((x - at + 1.5) % 1) - 0.5); high = Math.max(high, tall * Math.max(0, 1 - (d / wide) * 0.62)); }
    return shore - shore * 0.97 * (high + (ridged(x, 0.37) - 0.5) * 0.34);
  };
  const picture = g.createImageData(w, h), { data } = picture;
  for (let px = 0; px < w; px++) {
    const x = px / w, top = skyline(x);
    for (let py = Math.max(0, Math.floor(top)); py < shore; py++) {
      const y = py / w, down = (py - top) / (shore - top), i = (px + py * w) * 4, slant = x + y * 0.55;
      const high = ridged(slant, y * 1.5), lit = clamp((high - ridged(slant - 0.0035, y * 1.5 - 0.002)) * 9 + 0.5, 0, 1);
      const snow = smooth((high * 0.9 + lit * 0.3 - 0.66 - down * 0.4 - (noise(x, y, 40) - 0.5) * 0.3 - (noise(slant, y * 0.6, 18) - 0.5) * 0.3) / 0.06 + 0.5);
      const rock = [mix(48, 126, lit), mix(92, 160, lit), mix(118, 180, lit)], ice = [mix(176, 246, lit), mix(203, 247, lit), mix(220, 243, lit)], mist = smooth((down - 0.45) / 0.6) * 0.45;
      for (let k = 0; k < 3; k++) data[i + k] = mix(mix(rock[k], ice[k], snow), [150, 184, 178][k], mist);
      data[i + 3] = 255 * clamp(py - top, 0, 1);
    }
  }
  g.putImageData(picture, 0, 0);

  // Pine trees in three rows, the closest ones darkest
  const pine = (x, y, tall, colour) => {
    g.fillStyle = colour;
    g.fillRect(x - tall * 0.012, y - tall * 0.95, tall * 0.024, tall * 0.95);
    for (let t = 0; t < 1; t += 0.055) {
      const wide = tall * (0.03 + 0.2 * t) * (0.75 + rnd() * 0.5), up = y - tall * (1 - t * 0.93);
      g.beginPath(); g.moveTo(x, up - tall * 0.05); g.lineTo(x + wide, up + tall * 0.055); g.lineTo(x, up + tall * 0.035); g.lineTo(x - wide * (0.7 + rnd() * 0.5), up + tall * 0.06); g.fill();
    }
  };
  for (const [count, tall, base, light] of [[260, 0.1, 0.84, 36], [210, 0.13, 0.865, 28], [120, 0.16, 0.89, 20]]) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, size = h * tall * (0.5 + rnd() ** 2 * 1.1), y = h * (base + rnd() * 0.02), colour = `hsl(${98 + rnd() * 40},${18 + rnd() * 14}%,${light + rnd() * 9}%)`;
      for (const at of [x, x < 80 ? x + w : x > w - 80 ? x - w : null]) if (at !== null) pine(at, y, size, colour);
    }
  }
  // Grass along the water, and below it everything fades into the cloth
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * w, y = h * (0.865 + rnd() * 0.05);
    g.strokeStyle = `hsla(${70 + rnd() * 30},${34 + rnd() * 18}%,${30 + rnd() * 26}%,.7)`;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 26 - 13, y - rnd() * 7); g.stroke();
  }
  const fade = g.createLinearGradient(0, h * 0.885, 0, h * 0.99);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.4, "rgba(0,0,0,.72)");
  fade.addColorStop(1, "#000");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = fade;
  g.fillRect(0, h * 0.885, w, h);
  g.globalCompositeOperation = "source-over";
}

// A Hungarian vizsla that sits and looks to the side
function drawVizsla(g, size) {
  const k = size / 1024, coat = "#b05c2c", light = "#d08347", dark = "#7d3b1b", deep = "#4e2210";
  g.scale(k, k);
  g.lineJoin = g.lineCap = "round";
  g.save();
  g.translate(7, -28);
  g.scale(1.45, 1.45);
  const shape = (colour, path) => { const p = new Path2D(path); g.fillStyle = colour; g.fill(p); return p; };
  // Soft light or shade inside a shape
  const inside = (p, spots) => {
    g.save();
    g.clip(p);
    for (const [colour, x, y, rx, ry, tilt = 0] of spots) {
      g.save();
      g.translate(x, y); g.rotate(tilt); g.scale(rx, ry);
      const soft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      soft.addColorStop(0, colour); soft.addColorStop(1, colour + "00");
      g.fillStyle = soft;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    g.restore();
  };
  const line = (colour, wide, path) => { g.strokeStyle = colour; g.lineWidth = wide; g.stroke(new Path2D(path)); };

  // Tail, and the two legs on the far side
  shape(dark, "M430 640 C480 676 540 684 606 660 C616 656 620 666 610 672 C548 708 470 708 420 684 Z");
  shape(dark, "M236 400 C240 480 236 560 232 628 C230 650 214 660 196 672 C188 680 192 690 206 690 L262 690 C272 640 280 520 290 420 Z");
  // Body: a deep chest, a tucked belly and a long sloping back
  const trunk = shape(coat, "M196 214 C214 252 206 290 200 330 C196 372 214 420 244 452 C262 520 268 560 300 600 L330 690 L462 690 C500 660 506 590 488 520 C466 432 410 356 380 290 C364 252 356 190 340 140 L214 150 Z");
  inside(trunk, [[light, 236, 340, 62, 120, 0.1], [light, 400, 400, 40, 150, -0.5], [dark, 318, 480, 70, 130, 0.1], [dark, 262, 236, 60, 40, 0.4], [deep, 312, 610, 50, 80]]);
  // The front leg
  const leg = shape(coat, "M250 372 C238 380 236 400 238 420 C242 480 258 530 256 610 C256 640 250 654 228 670 C218 680 222 692 238 692 L300 692 C306 676 304 650 304 620 C306 540 326 470 328 410 C326 372 280 356 250 372 Z");
  inside(leg, [[coat, 284, 376, 70, 40], [light, 256, 480, 24, 120], [dark, 312, 520, 26, 150], [dark, 262, 690, 60, 16]]);
  line(dark, 4, "M250 688 L248 674 M270 689 L269 674");
  // The thigh and the back foot
  const thigh = shape(coat, "M486 520 C450 462 372 474 346 540 C330 584 340 628 366 652 C342 658 322 664 314 676 C308 688 316 692 330 692 L466 692 C506 660 508 580 486 520 Z");
  inside(thigh, [[light, 410, 540, 62, 60], [dark, 356, 640, 60, 34, 0.3], [dark, 486, 620, 34, 90]]);
  line(dark, 6, "M352 536 C334 582 342 628 370 654");
  line(dark, 4, "M338 688 L338 676 M358 689 L357 676");

  // Head: a long square muzzle, a small stop and a smooth skull
  const head = shape(coat, "M92 128 C120 116 152 108 178 98 C196 74 226 58 266 58 C314 60 344 90 346 134 C350 176 330 210 290 226 C262 236 226 226 204 212 C176 212 136 212 112 202 C96 196 92 186 90 172 C84 160 80 140 92 128 Z");
  inside(head, [[light, 230, 74, 80, 34, -0.3], [light, 140, 128, 70, 18, -0.25], [dark, 160, 208, 90, 18], [dark, 292, 214, 70, 36], [dark, 204, 118, 20, 22]]);
  line(deep, 4.5, "M104 184 C130 194 160 192 186 180");
  shape("#8f4b38", "M86 126 C100 116 118 120 116 134 C114 148 96 152 87 146 C80 140 80 132 86 126 Z");
  g.fillStyle = "#3c1a12"; g.beginPath(); g.ellipse(97, 138, 7, 4.5, 0.5, 0, 7); g.fill();
  // Eye: amber, with a dark rim
  g.fillStyle = deep; g.beginPath(); g.ellipse(203, 113, 15, 11.5, 0.15, 0, 7); g.fill();
  g.fillStyle = "#d99a3c"; g.beginPath(); g.ellipse(202, 113, 9.5, 8.5, 0, 0, 7); g.fill();
  g.fillStyle = "#1d0d07"; g.beginPath(); g.arc(200, 113, 5, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(198, 110, 2.2, 0, 7); g.fill();
  line(dark, 5, "M190 96 C200 90 212 92 220 98");
  // The long thin ear with a round tip
  const ear = shape("#93481f", "M262 84 C292 72 326 92 340 132 C354 176 348 236 318 262 C300 274 282 262 272 238 C258 200 238 150 246 112 C248 98 252 88 262 84 Z");
  inside(ear, [["#b86733", 288, 130, 26, 60, -0.2], [deep, 322, 220, 34, 70, 0.1], [deep, 256, 170, 14, 80, -0.2]]);
  line(dark, 4, "M262 84 C250 90 244 108 246 126 C250 164 262 206 274 240");
  g.restore();
}

// "Gurthy" with "Murphy" below it
function drawGurthyMurphy(g, size) {
  g.scale(size / 1024, size / 1024);
  g.fillStyle = g.strokeStyle = "#f3efd9";
  g.textAlign = "center";
  g.lineJoin = "round";
  g.lineWidth = 6;
  g.font = "italic 900 270px Georgia, 'Times New Roman', serif";
  for (const [word, y] of [["Gurthy", 440], ["Murphy", 720]]) {
    g.fillText(word, 512, y, 960);
    g.strokeText(word, 512, y, 960);
  }
}

// "You met me in a very climbing time of my life." under the dragon, as shapes, so that they look the same on every computer and phone.
// Drawn from the fonts Tinos Bold and Pinyon Script (both under the SIL Open Font License).
const CLIMBING_TIME_WORDS = "M59 519Q50 519 43 516Q37 512 37 505Q37 501 39 499Q42 497 44 497Q45 497 47 498Q48 499 48 501Q48 502 47 504Q46 505 44 505Q43 505 42 505Q41 505 40 504Q40 505 40 506Q40 511 46 514Q51 517 60 517Q72 517 88 505Q104 493 121 469Q127 459 134 450Q141 440 146 432Q133 446 123 454Q113 462 107 465Q100 467 97 467Q92 467 90 465Q88 462 88 458Q88 453 91 446Q95 438 101 430Q107 422 115 414Q124 406 128 401Q132 396 133 394Q135 392 135 390Q135 381 118 381Q110 381 102 384Q94 386 86 391Q78 396 72 402Q66 408 62 413Q59 419 59 424Q59 431 67 431Q72 431 78 428Q84 424 90 418Q96 413 100 407Q105 401 108 396Q111 391 112 389Q113 388 113 388Q114 388 114 390Q114 394 111 400Q108 406 103 412Q97 418 91 424Q85 429 78 432Q72 435 66 435Q61 435 59 432Q56 429 56 425Q56 419 60 413Q64 407 70 400Q76 394 84 389Q92 384 101 381Q110 378 118 378Q127 378 133 381Q139 384 139 391Q139 395 137 401Q135 406 129 413Q124 420 113 430Q103 440 97 447Q91 455 91 459Q91 462 92 464Q94 465 97 465Q100 465 105 463Q110 461 118 455Q126 449 137 438Q148 427 164 410Q173 400 180 395Q188 391 191 391Q193 391 193 392Q193 393 191 393L189 394Q178 398 167 412Q156 426 143 450Q131 472 117 488Q102 503 87 511Q73 519 59 519ZM184 474Q184 488 179 494Q174 501 164 501Q154 501 150 494Q145 488 145 474Q145 460 150 454Q154 447 164 447Q174 447 179 454Q184 461 184 474ZM171 474Q171 462 169 457Q168 453 164 453Q161 453 159 457Q158 462 158 474Q158 487 159 491Q161 496 164 496Q168 496 169 491Q171 486 171 474ZM219 496 216 497Q210 501 205 501Q193 501 193 486V454L189 452V449H206V484Q206 489 207 491Q209 494 212 494Q215 494 219 492V454L215 452V449H232V495L236 496V500H219ZM281 453 284 451Q290 447 295 447Q303 447 305 454Q314 447 321 447Q332 447 332 462V495L336 496V500H315V496L319 495V465Q319 460 318 457Q316 455 313 455Q310 455 306 457Q306 459 306 462V495L311 496V500H290V496L293 495V465Q293 460 292 457Q291 455 288 455Q285 455 281 457V495L285 496V500H264V496L268 495V454L264 452V449H280ZM360 447Q368 447 372 453Q376 458 376 470V475H354V476Q354 484 355 487Q356 491 359 492Q361 494 365 494Q369 494 375 493V497Q373 499 369 500Q365 501 361 501Q351 501 346 494Q341 488 341 474Q341 461 346 454Q350 447 360 447ZM359 453Q357 453 355 456Q354 460 354 469H364Q364 462 363 459Q363 456 362 454Q361 453 359 453ZM398 501Q392 501 389 498Q386 494 386 488V454H380V451L387 449L392 437H398V449H407V454H398V487Q398 491 400 493Q401 494 403 494Q405 494 409 493V498Q407 499 404 500Q401 501 398 501ZM452 453 455 451Q461 447 466 447Q473 447 476 454Q485 447 491 447Q503 447 503 462V495L507 496V500H486V496L490 495V465Q490 460 488 457Q487 455 484 455Q481 455 477 457Q477 459 477 462V495L481 496V500H460V496L464 495V465Q464 460 463 457Q461 455 458 455Q455 455 452 457V495L455 496V500H435V496L439 495V454L435 452V449H451ZM531 447Q539 447 543 453Q547 458 547 470V475H525V476Q525 484 526 487Q527 491 529 492Q532 494 536 494Q540 494 546 493V497Q544 499 540 500Q536 501 532 501Q522 501 517 494Q512 488 512 474Q512 461 516 454Q521 447 531 447ZM530 453Q528 453 526 456Q525 460 525 469H535Q535 462 534 459Q534 456 533 454Q532 453 530 453ZM592 495 596 496V500H574V496L579 495V454L575 452V449H592ZM578 431Q578 427 580 425Q582 422 585 422Q588 422 590 425Q592 427 592 431Q592 434 590 437Q588 439 585 439Q582 439 580 437Q578 434 578 431ZM617 453 620 451Q627 447 632 447Q643 447 643 462V495L647 496V500H627V496L630 495V465Q630 460 629 457Q627 455 624 455Q621 455 617 457V495L621 496V500H600V496L604 495V454L600 452V449H617ZM696 447Q712 447 712 462V495L716 496V500H701L700 496Q696 499 693 500Q691 501 688 501Q675 501 675 486Q675 480 677 477Q679 473 682 471Q686 470 694 469L699 469V462Q699 453 693 453Q689 453 684 455L683 462H680V449Q687 448 690 448Q693 447 696 447ZM699 474 695 474Q691 475 689 477Q688 480 688 485Q688 490 689 492Q690 494 693 494Q696 494 699 493ZM767 501H761L744 454L741 452V449H762V452L757 454L768 483L778 454L773 452V449H787V452L784 453ZM809 447Q817 447 821 453Q825 458 825 470V475H803V476Q803 484 804 487Q805 491 807 492Q810 494 814 494Q818 494 824 493V497Q822 499 818 500Q814 501 810 501Q800 501 795 494Q790 488 790 474Q790 461 794 454Q799 447 809 447ZM808 453Q806 453 804 456Q803 460 803 469H813Q813 462 812 459Q812 456 811 454Q810 453 808 453ZM848 459Q853 453 857 450Q861 447 864 447H866V466H864L861 459Q858 459 855 460Q851 462 848 464V495L855 496V500H830V496L835 495V454L830 452V449H848ZM889 502 872 454 869 452V449H891V452L886 454L895 482L904 454L899 452V449H913V452L910 453L893 503Q891 512 888 516Q886 520 884 522Q881 524 878 524Q874 524 870 523V510H873L875 517Q876 518 878 518Q880 518 881 517Q882 516 884 514Q885 512 886 510Q887 507 889 502Z M82 661Q81 661 79 655Q76 649 76 640Q69 639 64 634Q59 629 59 620Q59 610 64 600Q68 590 76 580Q67 578 62 572Q58 566 58 559Q58 553 62 547Q67 541 74 535Q82 530 92 527Q102 524 113 524Q115 524 117 524Q119 524 119 525Q119 526 118 526Q117 526 116 525Q114 525 112 525Q104 525 96 528Q87 531 79 537Q71 542 66 548Q61 555 61 562Q61 567 65 572Q70 576 77 578Q85 568 96 559Q106 550 118 543Q129 537 141 533Q152 529 162 529Q166 529 168 530Q170 532 170 535Q170 540 165 546Q160 552 151 558Q143 564 132 569Q122 574 110 577Q99 580 89 581Q78 592 71 604Q64 615 64 623Q64 629 67 633Q71 637 76 638Q76 627 80 617Q84 607 91 599Q97 591 106 586Q114 582 123 582Q130 582 133 585Q137 588 137 593Q137 600 132 608Q128 616 120 623Q112 631 102 635Q92 640 80 640Q79 640 78 640Q78 644 79 650Q80 656 83 659Q83 660 83 660Q83 660 83 660Q83 661 82 661ZM91 579Q99 578 110 574Q120 571 131 566Q141 561 149 555Q158 549 163 544Q168 539 168 535Q168 533 166 532Q165 531 162 531Q156 531 148 535Q139 539 129 545Q119 552 109 561Q99 569 91 579ZM80 638Q87 638 94 635Q101 631 107 626Q113 620 118 613Q123 607 126 601Q129 595 129 590Q129 584 122 584Q115 584 108 588Q100 592 93 600Q87 607 82 617Q78 627 78 638V638Q79 638 79 638Q80 638 80 638ZM168 635 172 636V640H152V636L156 635V567L152 566V562H168ZM191 635 195 636V640H175V636L179 635V594L175 592V589H191ZM179 571Q179 567 181 565Q183 562 185 562Q188 562 190 565Q192 567 192 571Q192 574 190 577Q188 579 185 579Q183 579 181 577Q179 574 179 571ZM215 593 217 591Q223 587 228 587Q235 587 237 594Q245 587 251 587Q261 587 261 602V635L265 636V640H246V636L250 635V605Q250 600 248 597Q247 595 244 595Q241 595 238 597Q238 599 238 602V635L242 636V640H223V636L226 635V605Q226 600 225 597Q224 595 221 595Q218 595 215 597V635L218 636V640H199V636L203 635V594L199 592V589H214ZM298 613Q298 603 296 598Q294 593 290 593Q289 593 287 594Q285 594 284 595V634Q286 635 290 635Q294 635 296 630Q298 625 298 613ZM272 567 268 566V562H284V581Q284 586 283 591Q285 590 288 588Q291 587 294 587Q302 587 306 593Q310 599 310 613Q310 626 305 634Q300 641 291 641Q285 641 272 637ZM331 635 336 636V640H315V636L320 635V594L316 592V589H331ZM319 571Q319 567 321 565Q323 562 326 562Q328 562 330 565Q332 567 332 571Q332 574 330 577Q328 579 326 579Q323 579 321 577Q319 574 319 571ZM355 593 358 591Q363 587 368 587Q379 587 379 602V635L382 636V640H363V636L367 635V605Q367 600 365 597Q364 595 361 595Q358 595 355 597V635L358 636V640H339V636L343 635V594L339 592V589H354ZM394 621Q387 617 387 605Q387 596 391 592Q396 587 404 587Q406 587 409 588Q412 588 413 589L422 583L424 585L419 594Q421 598 421 605Q421 614 417 618Q413 623 404 623Q401 623 398 622L397 627Q397 628 398 630Q400 631 402 631H411Q425 631 425 645Q425 651 423 656Q420 660 415 662Q411 665 404 665Q395 665 391 662Q386 658 386 653Q386 650 387 648Q389 646 393 642Q391 641 389 638Q387 635 387 631ZM416 649Q416 644 411 644H398Q394 647 394 652Q394 655 397 657Q399 659 404 659Q410 659 413 656Q416 654 416 649ZM404 618Q407 618 408 614Q410 611 410 605Q410 599 408 596Q407 593 404 593Q401 593 400 596Q399 599 399 605Q399 611 400 614Q401 618 404 618ZM465 641Q459 641 456 638Q453 634 453 628V594H448V591L454 589L459 577H465V589H473V594H465V627Q465 631 466 633Q467 634 469 634Q471 634 474 633V638Q473 639 470 640Q467 641 465 641ZM493 635 497 636V640H477V636L481 635V594L477 592V589H493ZM480 571Q480 567 482 565Q484 562 487 562Q489 562 491 565Q493 567 493 571Q493 574 491 577Q489 579 487 579Q484 579 482 577Q480 574 480 571ZM516 593 519 591Q525 587 529 587Q536 587 538 594Q547 587 553 587Q563 587 563 602V635L567 636V640H548V636L551 635V605Q551 600 550 597Q548 595 546 595Q543 595 539 597Q540 599 540 602V635L543 636V640H524V636L528 635V605Q528 600 526 597Q525 595 522 595Q520 595 516 597V635L520 636V640H500V636L504 635V594L500 592V589H515ZM589 587Q596 587 600 593Q603 598 603 610V615H583V616Q583 624 584 627Q585 631 587 632Q590 634 593 634Q597 634 603 633V637Q600 639 597 640Q593 641 590 641Q580 641 576 634Q571 628 571 614Q571 601 575 594Q580 587 589 587ZM588 593Q586 593 584 596Q583 600 583 609H592Q592 602 592 599Q591 596 591 594Q590 593 588 593ZM665 614Q665 628 661 634Q657 641 647 641Q639 641 634 634Q630 628 630 614Q630 600 634 594Q639 587 648 587Q657 587 661 594Q665 601 665 614ZM653 614Q653 602 652 597Q651 593 647 593Q644 593 643 597Q642 602 642 614Q642 627 643 631Q644 636 647 636Q651 636 652 631Q653 626 653 614ZM675 594H669V591L675 588V583Q675 572 679 567Q683 561 691 561Q695 561 698 562V574H695L694 568Q693 567 691 567Q687 567 687 581V589H695V594H687V635L693 636V640H671V636L675 635ZM736 593 738 591Q744 587 749 587Q756 587 758 594Q766 587 772 587Q782 587 782 602V635L786 636V640H767V636L771 635V605Q771 600 769 597Q768 595 765 595Q762 595 759 597Q759 599 759 602V635L763 636V640H744V636L747 635V605Q747 600 746 597Q745 595 742 595Q739 595 736 597V635L739 636V640H720V636L724 635V594L720 592V589H735ZM807 642 791 594 789 592V589H808V592L804 594L813 622L821 594L816 592V589H829V592L826 593L811 643Q808 652 806 656Q804 660 802 662Q800 664 797 664Q793 664 790 663V650H792L794 657Q795 658 797 658Q799 658 800 657Q801 656 802 654Q803 652 804 650Q805 647 807 642ZM869 635 873 636V640H853V636L857 635V567L853 566V562H869ZM892 635 896 636V640H876V636L880 635V594L876 592V589H892ZM880 571Q880 567 882 565Q884 562 886 562Q889 562 891 565Q892 567 892 571Q892 574 891 577Q889 579 886 579Q884 579 882 577Q880 574 880 571ZM904 594H898V591L904 588V583Q904 572 908 567Q912 561 920 561Q924 561 926 562V574H924L923 568Q922 567 920 567Q916 567 916 581V589H924V594H916V635L922 636V640H900V636L904 635ZM946 587Q954 587 957 593Q961 598 961 610V615H941V616Q941 624 942 627Q943 631 945 632Q947 634 951 634Q954 634 960 633V637Q958 639 954 640Q950 641 947 641Q938 641 933 634Q929 628 929 614Q929 601 933 594Q937 587 946 587ZM945 593Q943 593 942 596Q941 600 941 609H950Q950 602 949 599Q949 596 948 594Q947 593 945 593ZM973 642Q971 642 969 639Q967 636 967 633Q967 629 969 626Q971 623 973 623Q976 623 978 626Q980 629 980 633Q980 636 978 639Q976 642 973 642Z";

// A long dragon in dark red ink with clouds behind it, and white words below it. Everything between the lines is left open, so the cloth shows.
function drawClimbingTime(g, w) {
  g.scale(w / 1152, w / 1152);
  g.translate(64, 0);   // the words are wider than the dragon
  g.lineJoin = g.lineCap = "round";
  const ink = "#780812";
  const cut = (draw) => { g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = g.strokeStyle = "#000"; draw(); g.restore(); };
  const line = (path, wide) => { g.lineWidth = wide; g.stroke(new Path2D(path)); };
  // A dark shape with an open rim around it, so that it stands out from what is behind it
  const shape = (path, rim = 9) => { const p = new Path2D(path); if (rim) cut(() => { g.lineWidth = rim; g.stroke(p); }); g.fill(p); return p; };
  // A curved spike: from a wide foot along a bend to a sharp point
  const spike = (x, y, bx, by, x2, y2, wide, rim = 0) => {
    const far = Math.hypot(bx - x, by - y) || 1, nx = (-(by - y) / far) * wide / 2, ny = ((bx - x) / far) * wide / 2;
    shape(`M${x + nx} ${y + ny} Q${bx + nx * 0.9} ${by + ny * 0.9} ${x2} ${y2} Q${bx - nx * 0.9} ${by - ny * 0.9} ${x - nx} ${y - ny} Z`, rim);
  };
  g.fillStyle = g.strokeStyle = ink;

  // Clouds
  for (const [x, y, k, way] of [[92, 300, 1, 1], [420, 78, 0.95, 1], [838, 96, 1, -1], [640, 330, 0.8, 1], [934, 318, 0.72, -1]]) {
    g.save();
    g.translate(x, y); g.scale(k * way, k);
    line("M-78 34 C-96 8 -62 -18 -42 -2 C-44 -40 14 -50 22 -14 C46 -34 82 -8 66 18 C86 20 92 40 76 46 M-42 -2 C-26 6 -30 28 -46 24 C-56 20 -52 8 -44 12 M22 -14 C32 4 14 20 2 10 C-6 0 6 -10 12 0 M-60 46 L48 46 M-24 60 L84 60", 6);
    g.restore();
  }

  // The body: a line that winds from the neck to the tail, and how wide it is along the way
  const bends = [[262, 170], [312, 262], [388, 334], [470, 318], [512, 232], [552, 132], [634, 92], [704, 146], [722, 244], [778, 322], [856, 304], [896, 218], [934, 150], [972, 96]];
  const STEPS = 420, spine = Array.from({ length: STEPS + 1 }, (_, i) => {
    const f = (i / STEPS) * (bends.length - 1), k = Math.min(Math.floor(f), bends.length - 2), t = f - k, at = (j) => bends[clamp(j, 0, bends.length - 1)];
    return [0, 1].map((c) => { const [a, b, d, e] = [at(k - 1)[c], at(k)[c], at(k + 1)[c], at(k + 2)[c]]; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); });
  });
  const wideAt = (i) => { const t = i / STEPS; return 37 * (0.72 + 0.28 * smooth(t / 0.2)) * (1 - 0.8 * smooth((t - 0.5) / 0.5)); };
  // A spot on the body: "over" is -1 on the back and 1 on the belly
  const spot = (i, over) => {
    const k = clamp(Math.round(i), 1, STEPS - 1), [x, y] = spine[k], dx = spine[k + 1][0] - spine[k - 1][0], dy = spine[k + 1][1] - spine[k - 1][1], far = Math.hypot(dx, dy) || 1, wide = wideAt(k) * over;
    return [x - (dy / far) * wide, y + (dx / far) * wide];
  };

  // A leg with a tuft at the elbow, and a foot with four claws
  const leg = (path, [x, y], turn, k, tuft) => {
    if (tuft) for (const [dx, dy] of [[-34, -6], [-30, 10], [-20, 22]]) spike(tuft[0], tuft[1], tuft[0] + dx * 0.6, tuft[1] + dy * 0.3, tuft[0] + dx * tuft[2], tuft[1] + dy, 12);
    cut(() => line(path, 45 * k));
    line(path, 34 * k);
    cut(() => { g.setLineDash([3, 11]); line(path, 13 * k); g.setLineDash([]); });
    g.save();
    g.translate(x, y); g.rotate(turn); g.scale(k, k);
    for (const [a, long] of [[-0.95, 42], [-0.3, 52], [0.3, 50], [1.9, 36]]) {
      g.save();
      g.rotate(a);
      cut(() => line(`M0 0 L${long * 0.6} -4`, 22));
      line(`M0 0 L${long * 0.55} -5`, 13);
      spike(long * 0.5, -5, long * 0.95, -10, long * 1.25, 14, 12);
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill();
    g.restore();
  };
  // The two legs on the far side
  leg("M452 322 C486 352 520 350 548 372", [560, 376], 0.15, 0.82);
  leg("M724 220 C690 246 668 236 648 262", [642, 270], 2.2, 0.8);

  // Tail: long flames
  for (const [bx, by, x, y, wide] of [[1000, 70, 1012, 14, 22], [976, 52, 968, 6, 20], [952, 66, 926, 22, 18], [1000, 104, 1022, 78, 18], [990, 126, 1016, 134, 16], [944, 92, 906, 66, 15]]) spike(968, 104, bx, by, x, y, wide, 5);

  // Fins along the back
  for (let i = 26; i < STEPS - 8; i += 9) { const [x, y] = spot(i, -0.8), [x2, y2] = spot(i + 9, -1.72), [bx, by] = spot(i + 2, -1.5); spike(x, y, bx, by, x2, y2, 15 * (0.35 + wideAt(i) / 40)); }

  // The body in short pieces, so that a later one lies over an earlier one
  const piece = (from, to, over) => { g.beginPath(); for (let i = from; i <= to; i += 2) g.lineTo(...spot(i, -over)); for (let i = to; i >= from; i -= 2) g.lineTo(...spot(i, over)); g.closePath(); };
  piece(1, STEPS - 1, 1); g.fill();
  cut(() => {
    // The belly: a line along it and bands across it
    g.lineWidth = 4;
    g.beginPath(); for (let i = 2; i < STEPS - 14; i += 2) g.lineTo(...spot(i, 0.4)); g.stroke();
    for (let i = 4; i < STEPS - 24; i += 5.5) { g.lineWidth = 3.2; g.beginPath(); g.moveTo(...spot(i, 0.46)); g.quadraticCurveTo(...spot(i + 3, 0.7), ...spot(i + 2, 0.92)); g.stroke(); }
    // Scales, row by row
    g.lineWidth = 2.9;
    const rows = [-0.78, -0.45, -0.12, 0.2];
    for (let i = 6; i < STEPS - 30; i += 7) rows.forEach((over, r) => {
      const at = i + (r % 2) * 3.5;
      g.beginPath(); g.moveTo(...spot(at, over - 0.17)); g.bezierCurveTo(...spot(at + 6, over - 0.19), ...spot(at + 6, over + 0.19), ...spot(at, over + 0.17)); g.stroke();
    });
  });

  // The two legs on the near side
  leg("M352 302 C318 338 292 326 258 350", [246, 354], 2.75, 1, [318, 332, 1]);
  leg("M812 322 C842 352 868 346 890 366", [902, 372], 0.2, 0.86);

  // Mane: flames that blow back from the head
  for (const [x, y, bx, by, x2, y2, wide] of [
    [262, 118, 330, 84, 392, 116, 30], [262, 134, 336, 122, 380, 166, 32], [262, 152, 322, 158, 356, 212, 32], [252, 172, 296, 196, 316, 250, 30], [236, 184, 262, 222, 262, 276, 28], [216, 190, 226, 232, 210, 280, 24], [258, 104, 306, 56, 362, 62, 26],
  ]) spike(x, y, bx, by, x2, y2, wide, 7);
  // Horns with a branch
  shape("M232 92 C244 58 262 34 300 10 C290 32 286 44 284 54 C300 44 314 40 330 38 C306 54 284 74 262 102 Z", 8);
  shape("M204 84 C204 54 212 30 236 4 C234 24 234 34 236 44 C240 62 232 78 226 92 Z", 8);

  // Head: the lower jaw, the tongue, then the upper jaw with a curled nose
  shape("M252 176 C226 206 190 222 150 222 C122 224 98 214 84 194 C104 200 118 196 128 186 C150 194 176 186 196 164 Z");
  for (const [x, y, x2, y2, bx, by] of [[150, 220, 118, 262, 128, 238], [168, 220, 152, 274, 154, 246], [188, 216, 186, 268, 182, 240], [128, 220, 92, 244, 104, 234]]) spike(x, y, bx, by, x2, y2, 13);
  shape("M196 168 C168 176 148 170 126 158 C112 150 98 152 84 166 C90 144 110 134 130 142 C152 152 172 154 194 146 Z", 7);
  const top = shape("M262 184 C278 158 280 124 264 100 C246 78 218 74 196 84 C180 76 164 82 158 94 C142 92 124 94 108 88 C92 74 64 76 56 96 C48 116 60 134 80 134 C84 142 94 146 104 140 C130 128 160 136 184 148 C204 158 214 176 214 194 C232 200 250 198 262 184 Z", 9);
  cut(() => {
    // Teeth: open triangles along both jaws
    for (const [x, y, down] of [[92, 142, 17], [116, 134, 22], [140, 134, 14], [160, 139, 13], [178, 146, 12]]) { g.beginPath(); g.moveTo(x - 6, y - 7); g.lineTo(x + 6, y - 6); g.lineTo(x - 1, y - 7 + down); g.fill(); }
    for (const [x, y] of [[104, 200], [124, 196], [146, 197], [168, 192], [186, 184]]) { g.beginPath(); g.moveTo(x - 6, y + 9); g.lineTo(x + 6, y + 7); g.lineTo(x - 2, y - 7); g.fill(); }
    g.save();
    g.clip(top);
    // Nostril, wrinkles on the snout, the brow, the eye and the cheek
    line("M74 100 C64 102 64 118 76 118 C84 116 82 108 76 109", 4.5);
    line("M104 98 C112 106 112 118 104 126 M124 102 C132 110 132 118 126 126 M144 104 C152 112 152 120 148 128", 4);
    line("M160 104 C176 92 202 92 222 106", 6);
    g.beginPath(); g.ellipse(188, 118, 16, 10.5, 0.2, 0, 7); g.fill();
    line("M206 136 C228 132 240 146 234 162 C228 172 216 168 218 158 M226 122 C250 126 258 148 248 172", 4.5);
    g.restore();
  });
  g.beginPath(); g.arc(184, 118, 6, 0, 7); g.fill();
  // Tufts over the eye and an ear
  spike(168, 88, 168, 66, 146, 52, 13); spike(184, 82, 188, 58, 172, 38, 13);
  spike(250, 112, 276, 96, 304, 92, 20, 6);
  // Whiskers
  for (const path of ["M72 90 C44 70 26 44 46 22 C60 10 76 24 64 36", "M66 134 C40 146 14 168 22 204 C28 226 50 218 44 204"]) { cut(() => line(path, 12)); line(path, 6); }
  // The pearl he is after
  g.beginPath(); g.arc(36, 262, 15, 0, 7); g.fill();
  cut(() => line("M28 262 C28 252 40 250 44 258 C46 266 36 270 35 263", 3.5));

  // The words, with a thin open line around them where they touch the dragon
  const words = new Path2D(CLIMBING_TIME_WORDS), bigger = 1.1;
  g.translate(512, 385); g.scale(bigger, bigger); g.translate(-512, -385);
  cut(() => { g.lineWidth = 7; g.stroke(words); });
  g.fillStyle = "#fbeee6";
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 1.5;
  g.stroke(words);
  g.fill(words);
}
