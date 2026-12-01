import Link from "next/link";
import Image from "next/image";
import { client } from "/libs/client";
import Layout from "/components/Layout";
import FishPageHeader from "/components/FishPageHeader";
import FishPageFooter from "/components/FishPageFooter";
import { fetchAllPages } from "/libs/fetch_all_pages"; // サーバー用
import { shuffleArray } from "/libs/utils"; // クライアント安全
import { getOptimizedMicroCMSImage } from "/libs/utils";
import Head from 'next/head';
import { Line } from "react-chartjs-2";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
} from "chart.js";
import { useState } from "react";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const CHART_START_YEAR = 2023;

function parseCaptureMonth(info) {
    if (typeof info !== "string") return null;

    const match = info.match(/(\d{4})\.(\d{1,2})\./);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return null;

    return year * 12 + month - 1;
}

function getCumulativeMonthlyCounts(fishData, currentDate = new Date()) {
    const startMonth = CHART_START_YEAR * 12;
    const currentMonth = currentDate.getFullYear() * 12 + currentDate.getMonth();
    const monthCount = currentMonth - startMonth + 1;
    const monthlyIncrements = Array.from({ length: monthCount }, () => ({
        world: 0,
        japan: 0,
        newFish: [],
    }));

    fishData.forEach((fish) => {
        const captureInfos = [
            ...(Array.isArray(fish.record) ? fish.record.map((record) => record.info) : []),
            fish.thumbInfo,
        ];
        const captureMonths = captureInfos
            .map(parseCaptureMonth)
            .filter((month) => month !== null);
        if (captureMonths.length === 0) return;

        const firstCaptureMonth = Math.min(...captureMonths);
        if (firstCaptureMonth > currentMonth) return;

        const monthIndex = Math.max(0, firstCaptureMonth - startMonth);
        monthlyIncrements[monthIndex].world += 1;
        if (fish.isOversea === false) monthlyIncrements[monthIndex].japan += 1;
        if (firstCaptureMonth >= startMonth) {
            monthlyIncrements[monthIndex].newFish.push({
                id: fish.id,
                class: fish.class,
                latinName: fish.latinName,
                japaneseName: fish.japaneseName,
                isOversea: fish.isOversea,
                thumbImg: fish.thumbImg,
            });
        }
    });

    let worldTotal = 0;
    let japanTotal = 0;
    return monthlyIncrements.map((increment, index) => {
        worldTotal += increment.world;
        japanTotal += increment.japan;

        const year = CHART_START_YEAR + Math.floor(index / 12);
        const month = (index % 12) + 1;
        return {
            label: `${year}年${month}月`,
            world: worldTotal,
            japan: japanTotal,
            newFish: increment.newFish,
        };
    });
}

// SSG
export const getStaticProps = async() => {
    const NUM_MONTHS_TO_FETCH = 6; //ここを変更
    const months = [];
    const today = new Date();

    for (let i = 0; i < NUM_MONTHS_TO_FETCH; i++) {
        const targetDate = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const monthString = targetDate.toLocaleDateString('sv-SE').substring(0, 7); // "YYYY-MM"
        months.push(monthString);
    }

    // 月別リクエストを動的に生成 ---
    const commonRequests = [
        client.get({ endpoint: "uwphoto", queries: { filters: `book[contains]魚`, orders: `-updatedAt`, limit: 1}}),
        client.get({ endpoint: "uwphoto", queries: { filters: `book[contains]魚[and]isOversea[equals]false`, orders: `-updatedAt`, limit: 1}}),
        client.get({ endpoint: "uwphoto", queries: { filters: `book[contains]魚[and]isSpotlight[equals]true`, orders: `-updatedAt`, limit: 40}}),
    ];

    // `months` 配列から `fetchAllPages` のリクエスト配列を作る
    const monthlyRequests = months.map(month => {
        return fetchAllPages("uwphoto", {
            filters: `book[contains]魚[and]updatedAt[begins_with]${month}`,
            orders: `-updatedAt`
        });
    });

    const fishCaptureDataRequest = fetchAllPages("uwphoto", {
        filters: `book[contains]魚`,
        fields: "id,japaneseName,class,latinName,isOversea,record,thumbInfo,thumbImg",
    });
    const [
        data_fish, data_fish_ja, data_fish_slider, ...monthlyDataAndFishCaptureData
    ] = await Promise.all([...commonRequests, ...monthlyRequests, fishCaptureDataRequest]);
    const fishCaptureData = monthlyDataAndFishCaptureData.pop();

    const monthsDataForProps = months.map((month, index) => {
        const items = monthlyDataAndFishCaptureData[index];
        const [year, monthNum] = month.split('-');
        const displayString = `${year}年${parseInt(monthNum, 10)}月`;

        return {
            month: displayString, // 例: "2025年 11月"
            items: items,         // アイテムの配列
            count: items.length   // 件数
        };
    });

    return {
        props: {
            monthsData: monthsDataForProps,
            data_fish_slider: shuffleArray(data_fish_slider.contents), // 共通関数
            data_num: data_fish.totalCount,
            data_num_ja: data_fish_ja.totalCount,
            chartMonths: getCumulativeMonthlyCounts(fishCaptureData),
        },
    };
};

function Home({monthsData, data_fish_slider, data_num, data_num_ja, chartMonths}) {

    const description = '伊豆を中心に国内外を問わず未だ見ぬ魚を探して潜っているトラベルダイバーの"僕のだいびんぐらむ"です。個人で撮影した生態写真で魚図鑑を制作しています。'
    const [selectedChartPoint, setSelectedChartPoint] = useState(null);
    const chartData = {
        labels: chartMonths.map((monthData) => monthData.label),
        datasets: [
            {
                label: "全掲載種",
                data: chartMonths.map((monthData) => monthData.world),
                borderColor: "rgb(56, 189, 248)",
                backgroundColor: "rgba(56, 189, 248, 0.12)",
                pointBackgroundColor: "rgb(56, 189, 248)",
                pointRadius: 3,
                pointHitRadius: 10,
                tension: 0.25,
            },
            {
                label: "国内種",
                data: chartMonths.map((monthData) => monthData.japan),
                borderColor: "rgb(236, 72, 153)",
                backgroundColor: "rgba(236, 72, 153, 0.08)",
                pointBackgroundColor: "rgb(236, 72, 153)",
                pointRadius: 3,
                pointHitRadius: 10,
                tension: 0.25,
            },
        ],
    };
    const handleChartClick = (_, elements) => {
        const point = elements?.[0];
        if (!point) return;

        const monthData = chartMonths[point.index];

        setSelectedChartPoint({
            month: monthData.label,
            fish: monthData.newFish,
        });
    };
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        onClick: handleChartClick,
        plugins: {
            legend: { position: "bottom" },
        },
        scales: {
            x: {
                ticks: {
                    autoSkip: true,
                    maxTicksLimit: 16,
                    maxRotation: 0,
                },
            },
            y: {
                beginAtZero: true,
                ticks: { precision: 0 },
                title: { display: true, text: "累計掲載魚種数" },
            },
        },
    };
    return (
        <Layout title="風裏の魚図鑑" description={description} url="https://www.my-divingram.com/fish/recent_updates" imageUrl="https://www.my-divingram.com/img/logo/favicon_small.jpg">

            <Head>
                <meta name="robots" content="noindex" />
            </Head>

            <div className="px-3 md:px-20 font-sans">

                <FishPageHeader
                    data_fish_slider={data_fish_slider}
                    data_num={data_num}
                    data_num_ja={data_num_ja}
                    data_fish={null} // 最終更新日 (不要)
                    allFishList={null} // 検索 (不要)
                    showSearch={false} // 検索を非表示
                    showIndex={false}  // 索引を非表示
                />

                <section className="max-w-4xl mx-auto">
                    <div className="h-64 md:h-80 mb-8">
                        <Line data={chartData} options={chartOptions} />
                    </div>
                </section>

                {selectedChartPoint && (
                    <section
                        className="max-w-6xl mx-auto mb-7 rounded-2xl border-2 border-sky-200 bg-sky-50/80 p-4 shadow-md md:p-6"
                        aria-live="polite"
                    >
                        <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="h-10 w-1.5 shrink-0 rounded-full bg-sky-500" aria-hidden="true" />
                                <h2 className="text-lg font-bold text-sky-900 md:text-xl">
                                    {selectedChartPoint.month}
                                </h2>
                            </div>
                            <span className="shrink-0 rounded-full bg-sky-700 px-3 py-1.5 text-sm font-semibold text-white">
                                新規掲載 {selectedChartPoint.fish.length}種
                            </span>
                        </div>
                        {selectedChartPoint.fish.length === 0 ? (
                            <p className="py-4 text-center text-sm text-gray-500">この月に追加された魚種はありません。</p>
                        ) : (
                            <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                                {selectedChartPoint.fish.map((fish) => (
                                    <Link
                                        key={fish.id}
                                        href={`/fish/${fish.class}/${fish.latinName}`.replaceAll(" ", "_")}
                                        className="group relative block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
                                    >
                                        {fish.isOversea && (
                                            <div className="absolute right-0 top-0 z-10 w-[30%] max-w-[60px] bg-gray-800/50 shadow-sm">
                                                <div className="w-full px-[10%] py-[10%]">
                                                    <svg viewBox="0 0 30 10" className="block h-auto w-full fill-white">
                                                        <text
                                                            x="50%"
                                                            y="50%"
                                                            dy=".35em"
                                                            textAnchor="middle"
                                                            fontSize="9"
                                                            fontWeight="bold"
                                                            style={{dominantBaseline: "auto"}}
                                                        >
                                                            海外種
                                                        </text>
                                                    </svg>
                                                </div>
                                            </div>
                                        )}
                                        <div className="overflow-hidden rounded-lg bg-slate-50">
                                            {fish.thumbImg?.url && (
                                                <Image
                                                    src={fish.thumbImg.url.startsWith("/") ? fish.thumbImg.url : getOptimizedMicroCMSImage(fish.thumbImg.url, 300)}
                                                    alt={fish.japaneseName || fish.latinName}
                                                    width={300}
                                                    height={200}
                                                    style={{objectFit:"contain"}}
                                                    unoptimized={true}
                                                    className="h-auto w-full transition-transform duration-200 group-hover:scale-105"
                                                />
                                            )}
                                        </div>
                                        <h3 className="mt-2 truncate text-center text-xs font-medium leading-snug text-gray-700 md:text-sm">
                                            {fish.japaneseName || fish.latinName}
                                        </h3>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {monthsData?.map((monthData) => (
                    <section
                        key={monthData.month}
                        className="max-w-6xl mx-auto mb-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6"
                    >
                        <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="h-8 w-1 shrink-0 rounded-full bg-sky-400" aria-hidden="true" />
                                <h2 className="text-lg font-bold text-sky-800 md:text-xl">{monthData.month}</h2>
                            </div>
                            <span className="shrink-0 rounded-full bg-sky-50 px-3 py-1.5 text-sm font-semibold text-sky-700">
                                更新 {monthData.count}種
                            </span>
                        </div>
                        <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                            {monthData.items.map((data) => (
                                <Link
                                    key={data.id}
                                    href={`/fish/${data.class}/${data.latinName}`.replaceAll(" ", "_")}
                                    className="group relative block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
                                >
                                    {data.isOversea && (
                                        <div className="absolute right-0 top-0 z-10 w-[30%] max-w-[60px] bg-gray-800/50 shadow-sm">
                                            <div className="w-full px-[10%] py-[10%]">
                                                <svg viewBox="0 0 30 10" className="block h-auto w-full fill-white">
                                                    <text
                                                        x="50%"
                                                        y="50%"
                                                        dy=".35em"
                                                        textAnchor="middle"
                                                        fontSize="9"
                                                        fontWeight="bold"
                                                        style={{dominantBaseline: "auto"}}
                                                    >
                                                        海外種
                                                    </text>
                                                </svg>
                                            </div>
                                        </div>
                                    )}
                                    <div className="overflow-hidden rounded-lg bg-slate-50">
                                        <Image
                                            src={data.thumbImg.url.startsWith("/") ? data.thumbImg.url : getOptimizedMicroCMSImage(data.thumbImg.url, 300)}
                                            alt={data.japaneseName}
                                            width={300}
                                            height={200}
                                            style={{objectFit:"contain"}}
                                            unoptimized={true}
                                            className="h-auto w-full transition-transform duration-200 group-hover:scale-105"
                                        />
                                    </div>
                                    <h3 className="mt-2 truncate text-center text-xs font-medium leading-snug text-gray-700 md:text-sm">
                                        {data.japaneseName}
                                    </h3>
                                </Link>
                            ))}
                        </div>
                    </section>
                ))}
                <FishPageFooter />
            </div>
        </Layout>
    )
}

export default Home