import Link from "next/link";
import Image from "next/image";
import { Splide, SplideSlide } from "@splidejs/react-splide";
import "@splidejs/react-splide/css";
import { AutoScroll } from "@splidejs/splide-extension-auto-scroll";
import FishSearch from "./FishSearch";
import { getOptimizedMicroCMSImage } from "/libs/utils";

const kanaList = ["ア", "カ", "サ", "タ", "ナ", "ハ", "マ", "ヤ", "ラ", "ワ"];
const allHabitats = ["海水", "汽水", "淡水"];

const getHabitatColor = (habitatName) => {
    switch (habitatName) {
        case "海水": return "bg-blue-200 text-blue-700 border-blue-700";
        case "汽水": return "bg-sky-100 text-sky-700 border-sky-700";
        case "淡水": return "bg-cyan-100 text-cyan-700 border-cyan-700";
        default: return "bg-gray-100 text-gray-700 border-gray-700";
    }
};

export default function FishPageHeader({
    data_fish_slider,
    data_num,
    data_num_ja,
    data_fish,
    allFishList,
    popularFish,
    showSearch,
    showIndex,
    regionFilter,
    toggleRegion,
    selectedHabitats,
    toggleHabitat,
    clearAllFilters,
    isFilterActive,
    filteredCount,
    showRecentUpdatesButton = false
}) {
    const isPopularFishSlider = Array.isArray(popularFish);

    const getQueryObj = () => {
        const query = {};
        if (regionFilter && regionFilter !== 'all') query.region = regionFilter;
        if (selectedHabitats && selectedHabitats.length > 0) query.habitats = selectedHabitats.join(',');
        return query;
    };

    return (
        <>
            <h1 className="pt-10 pb-5 text-xl md:text-2xl text-center text-sky-800 font-black">風裏の魚図鑑</h1>
            {isPopularFishSlider && (
                <p className="text-xs text-center text-gray-500 mb-4 tracking-wider">今週のアクセスランキング</p>
            )}

            <Splide
                key={isPopularFishSlider ? "popular-fish" : "spotlight-fish"}
                options={{type:"loop", start:0, gap:"24px", drag:"free", perPage:10, breakpoints:{640:{perPage:3}}, autoScroll:{pauseOnHover:true, pauseOnFocus:false, rewind:false, speed:0.3}}}
                extensions={{AutoScroll}}
            >
                {isPopularFishSlider
                    ? popularFish.map((fish, index) => {
                        const rank = index + 1;
                        let badgeColor = "bg-white/80 text-gray-500 border-gray-100";
                        if (rank === 1) badgeColor = "bg-yellow-400 text-white border-yellow-400 shadow-sm";
                        if (rank === 2) badgeColor = "bg-gray-400 text-white border-gray-400 shadow-sm";
                        if (rank === 3) badgeColor = "bg-orange-400 text-white border-orange-400 shadow-sm";

                        return (
                            <SplideSlide key={fish.path}>
                                <div className="relative hover:opacity-80">
                                    <span className={`absolute top-1 left-1 z-10 flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-black border-2 ${badgeColor}`}>
                                        {rank}
                                    </span>
                                    <Link href={fish.path}>
                                        <Image src={fish.thumbImg.url.startsWith("/") ? fish.thumbImg.url : getOptimizedMicroCMSImage(fish.thumbImg.url, 300)} alt={fish.japaneseName} width={300} height={200} style={{objectFit:"contain"}} unoptimized={true} priority={true}/>
                                        <h2 className="pt-3 text-xs md:text-sm text-center text-gray-700 font-medium">{fish.japaneseName}</h2>
                                        <p className="pb-5 text-xs text-center text-gray-500">{fish.views}views</p>
                                    </Link>
                                </div>
                            </SplideSlide>
                        );
                    })
                    : data_fish_slider?.map((data) => (
                    <SplideSlide key={data.id}>
                        <div className="hover:opacity-80">
                            <Link href={`/fish/${data.class}/${data.latinName}`.replaceAll(" ", "_")}>
                                <Image src={data.thumbImg.url.startsWith("/") ? data.thumbImg.url : getOptimizedMicroCMSImage(data.thumbImg.url, 300)} alt={data.japaneseName} width={300} height={200} style={{objectFit:"contain"}} unoptimized={true} priority={true}/>
                                <h2 className="py-3 mb-2 text-xs md:text-sm text-center text-gray-700 font-medium">{data.japaneseName}</h2>
                            </Link>
                        </div>
                    </SplideSlide>
                ))}
            </Splide>

            <p className="pt-2 text-sm md:text-lg text-center text-gray-700 font-medium">掲載種 : {data_num}種</p>
            <p className="pb-4 text-sm md:text-lg text-center text-gray-700 font-medium">うち日本産魚類 : {data_num_ja}種</p>

            {showRecentUpdatesButton && (
                <div className="flex flex-col items-center gap-3 mb-6">
                    <Link href="/fish/recent_updates" className="group">
                        <div className="flex items-center gap-2.5 px-5 py-2 bg-white rounded-full border border-gray-100 shadow-sm group-hover:shadow-md group-hover:border-sky-200 transition-all duration-300 cursor-pointer">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
                            </span>
                            <span className="text-xs font-bold text-gray-600 group-hover:text-sky-700 tracking-wide transition-colors">
                                最近追加された魚たちを見る
                            </span>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3 text-gray-300 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all duration-300">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                            </svg>
                        </div>
                    </Link>
                </div>
            )}

            {/* {data_fish && data_fish[0] && (
                 <p className="pt-1 pb-6 text-xs md:text-sm text-center text-gray-700 font-medium">
                    最近の更新一覧は<Link href={"/fish/recent_updates"} className="underline hover:opacity-50">こちら</Link> (最終更新 : {data_fish[0].updatedAt.substr(0,10)})
                 </p>
            )} */}

            {/* フィルタボタンエリア */}
            {toggleRegion && (
                <div className="pt-2 pb-6 flex flex-col items-center gap-3 select-none">
                    <div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-2">
                        <div className="flex gap-1">
                            <button
                                onClick={() => toggleRegion('domestic')}
                                className={`px-3 py-1 text-[10px] md:text-xs font-bold border rounded-full shadow-sm transition-all duration-200
                                    ${regionFilter === 'domestic' ? "text-sky-800 bg-white border-sky-800" : "text-gray-400 bg-gray-100 border-gray-300 opacity-60 hover:opacity-100"}`}
                            >
                                国内種
                            </button>
                            <button
                                onClick={() => toggleRegion('oversea')}
                                className={`px-3 py-1 text-[10px] md:text-xs font-bold border rounded-full shadow-sm transition-all duration-200
                                    ${regionFilter === 'oversea' ? "text-sky-800 bg-white border-sky-800" : "text-gray-400 bg-gray-100 border-gray-300 opacity-60 hover:opacity-100"}`}
                            >
                                海外種
                            </button>
                        </div>

                        <div className="flex gap-1">
                            {allHabitats.map((h) => {
                                const isActive = selectedHabitats?.includes(h);
                                return (
                                    <button
                                        key={h}
                                        onClick={() => toggleHabitat(h)}
                                        className={`px-3 py-1 text-[10px] md:text-xs font-bold border rounded-full shadow-sm transition-all duration-200
                                            ${isActive ? getHabitatColor(h) : "bg-gray-100 text-gray-400 border-gray-300 opacity-60 hover:opacity-100"}`}
                                    >
                                        {h}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {isFilterActive && (
                        <div className="flex items-center gap-3 animate-fade-in-up">
                            <span className="text-xs md:text-sm text-gray-700 font-medium">
                                該当種 : {filteredCount}種
                            </span>
                            <button
                                onClick={clearAllFilters}
                                className="flex items-center gap-1 px-3 py-1 text-[11px] text-gray-500 bg-gray-50 hover:bg-gray-200 rounded-full transition-colors shadow-sm"
                            >
                                <span>条件をクリア</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* 検索 */}
            {showSearch && allFishList && (
                <FishSearch allFishList={allFishList} />
            )}

            {/* 索引 */}
            {showIndex && (
                <>
                    <p className="text-center text-sm md:text-lg text-gray-700 font-medium">索引</p>
                    <div className="pt-2 pb-10 flex justify-center space-x-3 text-gray-700 font-medium">
                        {kanaList.map((data) => (
                            <p key={data} className="text-xs md:text-base underline hover:opacity-50">
                                <Link
                                    href={{
                                        pathname: `/fish/kana/${data}`,
                                        query: getQueryObj()
                                    }}
                                >
                                    {data}
                                </Link>
                            </p>
                        ))}
                    </div>
                </>
            )}
        </>
    );
}